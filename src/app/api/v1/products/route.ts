import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSession } from '@/lib/auth';
import { Prisma } from '@prisma/client';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const isPublic = searchParams.get('public') === 'true';
    const categoryId = searchParams.get('categoryId');
    const search = searchParams.get('search');

    const session = await getSession(req);

    let companyId = session?.companyId;

    if (!companyId || isPublic) {
      // Find the primary Maa Mahamaya company for public catalog
      const company = await db.company.findFirst({
        where: { code: 'MMA-IND', deletedAt: null },
      }) || await db.company.findFirst({ where: { deletedAt: null } });

      if (!company) {
        return NextResponse.json([]);
      }
      companyId = company.id;
    }

    const whereClause: Prisma.ProductWhereInput = {
      companyId,
      deletedAt: null,
    };

    if (isPublic && !session) {
      whereClause.isPublished = true;
    }

    if (categoryId && categoryId !== 'all') {
      whereClause.categoryId = categoryId;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search } },
        { sku: { contains: search } },
        { description: { contains: search } },
      ];
    }

    if (isPublic && !session) {
      const publicProducts = await db.product.findMany({
        where: {
          companyId,
          deletedAt: null,
          isPublished: true,
          ...(categoryId && categoryId !== 'all' ? { categoryId } : {}),
          ...(search ? {
            OR: [
              { name: { contains: search } },
              { sku: { contains: search } },
              { description: { contains: search } },
            ],
          } : {}),
        },
        select: {
          id: true,
          sku: true,
          name: true,
          description: true,
          price: true,
          unit: true,
          type: true,
          imageUrl: true,
          specifications: true,
          materialGrade: true,
          qualityGrade: true,
          packagingDetails: true,
          category: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      return NextResponse.json(publicProducts);
    }

    const products = await db.product.findMany({
      where: whereClause,
      include: {
        category: true,
        boms: {
          where: { isActive: true },
          include: {
            items: {
              include: { rawMaterial: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(products);
  } catch (error) {
    console.error('Products fetch error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      name,
      sku,
      description,
      price = 0,
      cost = 0,
      unit = 'pcs',
      type = 'Finished',
      categoryId,
      imageUrl,
      specifications,
      materialGrade,
      qualityGrade,
      packagingDetails,
      isPublished = true,
    } = body;

    if (!name || !sku) {
      return NextResponse.json({ error: 'Name and SKU are required' }, { status: 400 });
    }

    // Check SKU duplicate in company
    const existingProduct = await db.product.findFirst({
      where: {
        companyId: session.companyId,
        sku: sku.trim(),
        deletedAt: null,
      },
    });

    if (existingProduct) {
      return NextResponse.json({ error: 'A product with this SKU already exists.' }, { status: 400 });
    }

    const product = await db.product.create({
      data: {
        companyId: session.companyId,
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        description,
        price: parseFloat(price) || 0,
        cost: parseFloat(cost) || 0,
        unit,
        type,
        categoryId: categoryId || null,
        imageUrl: imageUrl || null,
        specifications: typeof specifications === 'object' ? JSON.stringify(specifications) : specifications,
        materialGrade,
        qualityGrade,
        packagingDetails,
        isPublished: Boolean(isPublished),
      },
      include: { category: true },
    });

    await db.auditLog.create({
      data: {
        companyId: session.companyId,
        userId: session.userId,
        action: 'Create Product',
        entity: 'Product',
        entityId: product.id,
        details: `Created product ${product.name} (${product.sku})`,
      },
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    console.error('Create product error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
