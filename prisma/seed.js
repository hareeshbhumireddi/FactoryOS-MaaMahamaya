/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Maa Mahamaya Enterprise FactoryOS AI Database...');

  const passwordHash = await bcrypt.hash('controlled-synthetic-password-2026', 10);

  // 1. Primary Company Tenant: Maa Mahamaya
  let company = await prisma.company.findFirst({ where: { code: 'MMA-IND' } });
  if (!company) {
    company = await prisma.company.create({
      data: {
        name: 'Maa Mahamaya',
        code: 'MMA-IND',
        email: 'contact-not-verified@maamahamaya.demo',
        phone: 'Contact number pending verification',
        address: 'Verified address pending administrator entry',
        gstNumber: null,
        panNumber: null,
        cinNumber: null,
        website: 'https://maamahamaya.demo',
        industryType: 'Manufacturing & Heavy Engineering (synthetic configuration)',
        plantLocation: 'Plant location pending administrator entry',
        config: JSON.stringify({
          isoCertified: false,
          certificationStatus: 'Pending verification',
          safetyStandards: 'Pending administrator confirmation',
          allowOvertime: true,
          pfRate: 0.12,
          esiRate: 0.0075,
        }),
      },
    });
  }
  company = await prisma.company.update({
    where: { id: company.id },
    data: {
      name: 'Maa Mahamaya',
      email: 'contact-not-verified@maamahamaya.demo',
      phone: 'Contact number pending verification',
      address: 'Verified address pending administrator entry',
      gstNumber: null,
      panNumber: null,
      cinNumber: null,
      website: 'https://maamahamaya.demo',
      industryType: 'Manufacturing & Heavy Engineering (synthetic configuration)',
      plantLocation: 'Plant location pending administrator entry',
      config: JSON.stringify({
        isoCertified: false,
        certificationStatus: 'Pending verification',
        safetyStandards: 'Pending administrator confirmation',
        allowOvertime: true,
        pfRate: 0.12,
        esiRate: 0.0075,
      }),
    },
  });
  console.log(`Verified Company Tenant: ${company.name} (${company.code})`);

  // 2. Departments
  const deptSpecs = [
    { code: 'PROD', name: 'Production', description: 'Heavy machining, CNC profiling, stamping and fabrication' },
    { code: 'MAINT', name: 'Maintenance', description: 'Preventative tooling, mechanical repairs, and breakdown response' },
    { code: 'QA', name: 'Quality Assurance', description: 'Metrology inspection, CMM validation, and metallurgical certifications' },
    { code: 'INV', name: 'Inventory & Warehouse', description: 'Raw material intake, inventory buffer, and dispatch staging' },
    { code: 'HR', name: 'Human Resources', description: 'Recruitment, employee lifecycle, training, and payroll' },
    { code: 'FIN', name: 'Finance & Accounts', description: 'General ledger, invoicing, tax compliance, and procurement disbursements' },
    { code: 'HSE', name: 'Safety & Environment', description: 'Shopfloor safety inspections, risk mitigation, and hazard containment' },
  ];

  const departments = {};
  for (const ds of deptSpecs) {
    let dept = await prisma.department.findFirst({
      where: { companyId: company.id, code: ds.code },
    });
    if (!dept) {
      dept = await prisma.department.create({
        data: { companyId: company.id, code: ds.code, name: ds.name, description: ds.description },
      });
    }
    departments[ds.code] = dept;
  }
  console.log(`Created ${Object.keys(departments).length} Departments`);

  // 3. Designations
  const desigSpecs = [
    { code: 'DES-GM', title: 'Plant General Manager', level: 5 },
    { code: 'DES-MGR', title: 'Department Manager', level: 4 },
    { code: 'DES-SUP', title: 'Production Supervisor', level: 3 },
    { code: 'DES-HR', title: 'Senior HR Executive', level: 3 },
    { code: 'DES-CNC', title: 'Senior CNC Machinist', level: 2 },
    { code: 'DES-MNT', title: 'Maintenance Technician', level: 2 },
    { code: 'DES-QA', title: 'Quality Inspector', level: 2 },
    { code: 'DES-WRK', title: 'Machine Operator', level: 1 },
  ];

  const designations = {};
  for (const des of desigSpecs) {
    let d = await prisma.designation.findFirst({
      where: { companyId: company.id, code: des.code },
    });
    if (!d) {
      d = await prisma.designation.create({
        data: { companyId: company.id, code: des.code, title: des.title, level: des.level },
      });
    }
    designations[des.code] = d;
  }

  // 4. Shifts
  const shiftSpecs = [
    { code: 'SHIFT-A', name: 'Morning Shift A', startTime: '06:00', endTime: '14:00', breakMinutes: 45, isOvernight: false },
    { code: 'SHIFT-B', name: 'Evening Shift B', startTime: '14:00', endTime: '22:00', breakMinutes: 45, isOvernight: false },
    { code: 'SHIFT-C', name: 'Night Shift C', startTime: '22:00', endTime: '06:00', breakMinutes: 45, isOvernight: true },
    { code: 'SHIFT-GEN', name: 'General Shift', startTime: '08:30', endTime: '17:00', breakMinutes: 60, isOvernight: false },
  ];

  const shifts = {};
  for (const s of shiftSpecs) {
    let sh = await prisma.shift.findFirst({
      where: { companyId: company.id, code: s.code },
    });
    if (!sh) {
      sh = await prisma.shift.create({
        data: {
          companyId: company.id,
          code: s.code,
          name: s.name,
          startTime: s.startTime,
          endTime: s.endTime,
          breakMinutes: s.breakMinutes,
          isOvernight: s.isOvernight,
        },
      });
    }
    shifts[s.code] = sh;
  }

  // 5. Leave Types
  const leaveTypeSpecs = [
    { code: 'CL', name: 'Casual Leave', annualQuota: 12, isCarryForward: false },
    { code: 'SL', name: 'Sick Leave', annualQuota: 10, isCarryForward: true },
    { code: 'EL', name: 'Earned / Privilege Leave', annualQuota: 15, isCarryForward: true },
  ];

  const leaveTypes = {};
  for (const lt of leaveTypeSpecs) {
    let l = await prisma.leaveType.findFirst({
      where: { companyId: company.id, code: lt.code },
    });
    if (!l) {
      l = await prisma.leaveType.create({
        data: { companyId: company.id, code: lt.code, name: lt.name, annualQuota: lt.annualQuota, isCarryForward: lt.isCarryForward },
      });
    }
    leaveTypes[lt.code] = l;
  }

  // 6. Employees & The 6 Role-Based Demo Accounts
  const demoAccounts = [
    {
      role: 'Super Admin',
      email: 'superadmin@factoryos.demo',
      name: 'Vikramaditya Singhania',
      code: 'MMA-DIR-001',
      dept: 'PROD',
      desig: 'DES-GM',
      shift: 'SHIFT-GEN',
      basic: 75000,
      hra: 30000,
      conv: 5000,
      med: 3000,
      spec: 12000,
    },
    {
      role: 'Company Admin',
      email: 'admin@maa-mahamaya.demo',
      name: 'Rajeshwar Rao',
      code: 'MMA-EMP-001',
      dept: 'PROD',
      desig: 'DES-GM',
      shift: 'SHIFT-GEN',
      basic: 60000,
      hra: 24000,
      conv: 4000,
      med: 2500,
      spec: 9500,
    },
    {
      role: 'HR Admin',
      email: 'hr@maa-mahamaya.demo',
      name: 'Pooja Sharma',
      code: 'MMA-EMP-002',
      dept: 'HR',
      desig: 'DES-HR',
      shift: 'SHIFT-GEN',
      basic: 38000,
      hra: 15200,
      conv: 2500,
      med: 1500,
      spec: 2800,
    },
    {
      role: 'Department Manager',
      email: 'manager@maa-mahamaya.demo',
      name: 'Arvind Swaminathan',
      code: 'MMA-EMP-003',
      dept: 'PROD',
      desig: 'DES-MGR',
      shift: 'SHIFT-GEN',
      basic: 48000,
      hra: 19200,
      conv: 3000,
      med: 2000,
      spec: 5800,
    },
    {
      role: 'Supervisor',
      email: 'supervisor@maa-mahamaya.demo',
      name: 'Manoj Tiwari',
      code: 'MMA-EMP-004',
      dept: 'PROD',
      desig: 'DES-SUP',
      shift: 'SHIFT-A',
      basic: 32000,
      hra: 12800,
      conv: 2000,
      med: 1250,
      spec: 1950,
    },
    {
      role: 'Employee',
      email: 'employee@maa-mahamaya.demo',
      name: 'Sunil Kumar',
      code: 'MMA-EMP-005',
      dept: 'PROD',
      desig: 'DES-CNC',
      shift: 'SHIFT-A',
      basic: 24000,
      hra: 9600,
      conv: 1600,
      med: 1250,
      spec: 1550,
    },
  ];

  const employeesMap = {};
  for (const acc of demoAccounts) {
    const gross = acc.basic + acc.hra + acc.conv + acc.med + acc.spec;

    // Check or create Employee
    let emp = await prisma.employee.findFirst({
      where: { companyId: company.id, employeeCode: acc.code },
    });
    if (!emp) {
      emp = await prisma.employee.create({
        data: {
          companyId: company.id,
          employeeCode: acc.code,
          firstName: acc.name.split(' ')[0],
          lastName: acc.name.split(' ')[1] || '',
          fullName: acc.name,
          workEmail: acc.email,
          phone: '+91 98765 4321' + acc.code.slice(-1),
          departmentId: departments[acc.dept].id,
          designationId: designations[acc.desig].id,
          shiftId: shifts[acc.shift].id,
          employmentType: 'FullTime',
          status: 'Active',
          basicSalary: acc.basic,
          hra: acc.hra,
          conveyanceAllowance: acc.conv,
          medicalAllowance: acc.med,
          specialAllowance: acc.spec,
          grossSalary: gross,
          salary: gross,
          pfApplicable: true,
          pfNumber: 'PF-MMA-' + acc.code.slice(-3),
          esiApplicable: gross <= 21000,
          panNumber: 'ABCDE' + acc.code.slice(-3) + 'Z',
          bankAccountNumber: '91802004812' + acc.code.slice(-1),
          bankIfsc: 'SBIN0001234',
          bankName: 'State Bank of India',
        },
      });
    }
    employeesMap[acc.email] = emp;

    // Check or create linked User
    let user = await prisma.user.findFirst({
      where: { email: acc.email.toLowerCase().trim() },
    });
    if (!user) {
      user = await prisma.user.create({
        data: {
          companyId: company.id,
          employeeId: emp.id,
          name: acc.name,
          email: acc.email.toLowerCase().trim(),
          passwordHash,
          role: acc.role,
          isActive: 'true',
          lastLoginAt: new Date(),
        },
      });
    } else {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          employeeId: emp.id,
          role: acc.role,
          passwordHash,
          isActive: 'true',
        },
      });
    }

    // Seed Leave Balances for 2026
    for (const ltCode of Object.keys(leaveTypes)) {
      const lt = leaveTypes[ltCode];
      const existingBal = await prisma.leaveBalance.findFirst({
        where: { employeeId: emp.id, leaveTypeId: lt.id, year: 2026 },
      });
      if (!existingBal) {
        await prisma.leaveBalance.create({
          data: {
            companyId: company.id,
            employeeId: emp.id,
            leaveTypeId: lt.id,
            year: 2026,
            totalAllocated: lt.annualQuota,
            used: 2,
            pending: 0,
            remaining: lt.annualQuota - 2,
          },
        });
      }
    }
  }
  console.log(`Seeded 6 Role-Based Accounts with linked Employees, Users and Leave Balances.`);

  // 7. Attendance Records for past 30 days
  const today = new Date();
  for (const email of ['employee@maa-mahamaya.demo', 'supervisor@maa-mahamaya.demo']) {
    const emp = employeesMap[email];
    if (!emp) continue;

    for (let dayOffset = 0; dayOffset < 30; dayOffset++) {
      const attDate = new Date(today);
      attDate.setDate(today.getDate() - dayOffset);
      attDate.setHours(0, 0, 0, 0);

      // Skip Sundays
      if (attDate.getDay() === 0) continue;

      const existingAtt = await prisma.attendance.findFirst({
        where: { employeeId: emp.id, date: attDate },
      });

      if (!existingAtt) {
        const cin = new Date(attDate);
        cin.setHours(6, 0 + (dayOffset % 15), 0);
        const cout = new Date(attDate);
        cout.setHours(14, 30 + (dayOffset % 30), 0);
        const workingHours = parseFloat(((cout - cin) / (1000 * 60 * 60)).toFixed(2));
        const overtimeHours = workingHours > 8.0 ? parseFloat((workingHours - 8.0).toFixed(2)) : 0;

        await prisma.attendance.create({
          data: {
            employeeId: emp.id,
            date: attDate,
            clockIn: cin,
            clockOut: cout,
            workingHours,
            overtimeHours,
            lateMinutes: dayOffset % 5 === 0 ? 10 : 0,
            status: 'Present',
            verifiedBy: 'Manoj Tiwari (Supervisor)',
          },
        });
      }
    }
  }
  console.log(`Seeded 30-Day Attendance Records for shopfloor demo accounts.`);

  // 8. Categories, Products and Raw Materials
  const catMachining = await prisma.category.upsert({
    where: { id: 'cat-machining' },
    update: {},
    create: { id: 'cat-machining', companyId: company.id, name: 'Precision Machining', description: 'CNC Turned and milled components' },
  });

  const catStructural = await prisma.category.upsert({
    where: { id: 'cat-structural' },
    update: {},
    create: { id: 'cat-structural', companyId: company.id, name: 'Structural Components', description: 'Forged flanges and fabricated machine bases' },
  });

  const catHydraulic = await prisma.category.upsert({
    where: { id: 'cat-hydraulic' },
    update: {},
    create: { id: 'cat-hydraulic', companyId: company.id, name: 'Heavy Industrial Assemblies', description: 'Honed cylinders and fluid power units' },
  });

  // Raw Materials
  const rawSpecs = [
    { sku: 'MMA-RAW-001', name: 'Alloy Steel Round Bar EN24', cost: 85, unit: 'kg', minStock: 2500, currentStock: 8400, categoryId: catMachining.id },
    { sku: 'MMA-RAW-002', name: 'Forged Carbon Steel Billets ASTM A105', cost: 92, unit: 'kg', minStock: 1800, currentStock: 4200, categoryId: catStructural.id },
    { sku: 'MMA-RAW-003', name: 'Seamless Steel Tubing St52.3', cost: 145, unit: 'kg', minStock: 1200, currentStock: 950, categoryId: catHydraulic.id }, // LOW STOCK!
    { sku: 'MMA-RAW-004', name: 'Extruded Aluminum Billets 6061-T6', cost: 240, unit: 'kg', minStock: 800, currentStock: 2100, categoryId: catMachining.id },
    { sku: 'MMA-RAW-005', name: 'Case Hardening Steel 16MnCr5', cost: 110, unit: 'kg', minStock: 1500, currentStock: 3800, categoryId: catMachining.id },
  ];

  const rawMaterials = {};
  for (const rw of rawSpecs) {
    let r = await prisma.rawMaterial.findFirst({
      where: { companyId: company.id, sku: rw.sku },
    });
    if (!r) {
      r = await prisma.rawMaterial.create({
        data: {
          companyId: company.id,
          sku: rw.sku,
          name: rw.name,
          cost: rw.cost,
          unit: rw.unit,
          minStock: rw.minStock,
          currentStock: rw.currentStock,
          categoryId: rw.categoryId,
        },
      });
    }
    rawMaterials[rw.sku] = r;
  }

  // Products
  const prodSpecs = [
    {
      sku: 'MMA-PRD-001',
      name: 'High-Tensile Precision Machined Shaft',
      price: 1850,
      cost: 1120,
      unit: 'pcs',
      categoryId: catMachining.id,
      specifications: 'Diameter: 45mm ±0.005mm; Length: 350mm; Surface Finish: Ra 0.4',
      materialGrade: 'EN24 / 817M40 Alloy Steel',
      qualityGrade: 'Synthetic grade - pending verification',
      description: 'Hardened and precision-ground multi-diameter steel shaft for industrial gearboxes.',
    },
    {
      sku: 'MMA-PRD-002',
      name: 'Heavy Industrial Flange Assembly',
      price: 3400,
      cost: 2100,
      unit: 'pcs',
      categoryId: catStructural.id,
      specifications: 'Nominal Bore: 100mm (4 Inch); Pressure Rating: 300#',
      materialGrade: 'ASTM A105 Forged Carbon Steel',
      qualityGrade: 'Synthetic hydrotest record - pending verification',
      description: 'High-pressure forged steel weld neck flange engineered for petrochemical piping.',
    },
    {
      sku: 'MMA-PRD-003',
      name: 'Reinforced Hydraulic Cylinder Body',
      price: 8900,
      cost: 5400,
      unit: 'pcs',
      categoryId: catHydraulic.id,
      specifications: 'Bore: 80mm; Stroke: 400mm; Pressure: 250 Bar',
      materialGrade: 'St52.3 / E355 Cold Drawn Seamless',
      qualityGrade: 'Synthetic bore grade - pending verification',
      description: 'Micro-honed seamless hydraulic barrel designed for earthmoving equipment.',
    },
  ];

  const products = {};
  for (const ps of prodSpecs) {
    let p = await prisma.product.findFirst({
      where: { companyId: company.id, sku: ps.sku },
    });
    if (!p) {
      p = await prisma.product.create({
        data: {
          companyId: company.id,
          sku: ps.sku,
          name: ps.name,
          price: ps.price,
          cost: ps.cost,
          unit: ps.unit,
          categoryId: ps.categoryId,
          specifications: ps.specifications,
          materialGrade: ps.materialGrade,
          qualityGrade: ps.qualityGrade,
          description: ps.description,
          isPublished: true,
        },
      });
    } else {
      p = await prisma.product.update({
        where: { id: p.id },
        data: {
          name: ps.name,
          price: ps.price,
          cost: ps.cost,
          unit: ps.unit,
          categoryId: ps.categoryId,
          specifications: ps.specifications,
          materialGrade: ps.materialGrade,
          qualityGrade: ps.qualityGrade,
          description: ps.description,
          isPublished: true,
        },
      });
    }
    products[ps.sku] = p;
  }
  console.log(`Seeded Verified Products and Raw Materials.`);

  // 9. Warehouses & Inventory
  let warehouse = await prisma.warehouse.findFirst({
    where: { companyId: company.id, name: 'Central Raw Materials Store' },
  });
  if (!warehouse) {
    warehouse = await prisma.warehouse.create({
      data: {
        companyId: company.id,
        name: 'Central Raw Materials Store',
        location: 'Bay 1 North Wing',
      },
    });
  }

  for (const sku of Object.keys(rawMaterials)) {
    const rm = rawMaterials[sku];
    const existingInv = await prisma.inventoryItem.findFirst({
      where: { companyId: company.id, warehouseId: warehouse.id, rawMaterialId: rm.id },
    });
    if (!existingInv) {
      await prisma.inventoryItem.create({
        data: {
          companyId: company.id,
          warehouseId: warehouse.id,
          rawMaterialId: rm.id,
          quantity: rm.currentStock,
          batchNumber: `BAT-2026-${sku.slice(-3)}`,
        },
      });
    }
  }

  // 10. Bill of Materials (BOM)
  for (const sku of Object.keys(products)) {
    const prod = products[sku];
    let bom = await prisma.billOfMaterials.findFirst({
      where: { companyId: company.id, productId: prod.id },
    });
    if (!bom) {
      bom = await prisma.billOfMaterials.create({
        data: {
          companyId: company.id,
          productId: prod.id,
          name: `BOM for ${prod.name}`,
          version: '1.0',
          isActive: true,
        },
      });

      // Link raw material
      const rawMat = rawMaterials[sku === 'MMA-PRD-001' ? 'MMA-RAW-001' : sku === 'MMA-PRD-002' ? 'MMA-RAW-002' : 'MMA-RAW-003'];
      if (rawMat) {
        await prisma.bOMItem.create({
          data: {
            bomId: bom.id,
            rawMaterialId: rawMat.id,
            quantity: sku === 'MMA-PRD-001' ? 8.5 : sku === 'MMA-PRD-002' ? 18.0 : 35.0,
          },
        });
      }
    }
  }

  // 11. Machinery Assets
  const machineSpecs = [
    { code: 'MAC-001', name: '5-Axis CNC Milling Center', status: 'Operational', hours: 1840, location: 'Bay 2 CNC Hall' },
    { code: 'MAC-002', name: '500-Ton Hydraulic Stamping Press', status: 'Operational', hours: 2450, location: 'Bay 3 Press Shop' },
    { code: 'MAC-003', name: 'Automated Fiber Laser Cutting Bay', status: 'Maintenance', hours: 3120, location: 'Bay 1 Profiling' },
    { code: 'MAC-004', name: 'High-Precision CMM Inspection Center', status: 'Operational', hours: 940, location: 'Metrology Lab' },
    { code: 'MAC-005', name: 'Heavy Duty Horizontal Lathe', status: 'Breakdown', hours: 4200, location: 'Bay 2 Lathe Line' },
  ];

  const machines = {};
  for (const ms of machineSpecs) {
    let m = await prisma.machine.findFirst({
      where: { companyId: company.id, code: ms.code },
    });
    if (!m) {
      m = await prisma.machine.create({
        data: {
          companyId: company.id,
          code: ms.code,
          name: ms.name,
          status: ms.status,
          runningHours: ms.hours,
          location: ms.location,
          category: 'Machining',
        },
      });
    }
    machines[ms.code] = m;
  }

  // 12. Maintenance Breakdown Ticket
  const latheMachine = machines['MAC-005'];
  if (latheMachine) {
    const existingLog = await prisma.maintenanceLog.findFirst({
      where: { machineId: latheMachine.id },
    });
    if (!existingLog) {
      await prisma.maintenanceLog.create({
        data: {
          companyId: company.id,
          machineId: latheMachine.id,
          type: 'Breakdown',
          priority: 'Critical',
          title: 'Spindle Bearing Thermal Overload',
          description: 'Spindle bearing vibration and excessive thermal rise during rough turning cycle.',
          status: 'InProgress',
          downtimeHours: 4.5,
          partsCost: 12500,
          laborCost: 3500,
          cost: 16000,
          totalCost: 16000,
          scheduledAt: new Date(),
        },
      });
    }
  }

  // 13. Production Orders
  const prodShaft = products['MMA-PRD-001'];
  const bomShaft = await prisma.billOfMaterials.findFirst({ where: { productId: prodShaft.id } });
  if (prodShaft && bomShaft) {
    const existingOrder = await prisma.productionOrder.findFirst({
      where: { companyId: company.id, productId: prodShaft.id },
    });
    if (!existingOrder) {
      await prisma.productionOrder.create({
        data: {
          companyId: company.id,
          orderNumber: 'PROD-2026-001',
          productId: prodShaft.id,
          bomId: bomShaft.id,
          machineId: machines['MAC-001'].id,
          targetQuantity: 150,
          quantity: 150,
          actualQuantity: 146,
          rejectedQuantity: 4,
          status: 'InProgress',
          cost: 168000,
          startDate: new Date(),
          supervisorNotes: 'Hardness testing 54 HRC achieved. 4 rejected due to tool wear on OD turning.',
        },
      });
    }
  }

  // 14. Payroll Periods & Payslips for Oct & Nov 2026
  for (const m of [10, 11]) {
    const period = await prisma.payrollPeriod.upsert({
      where: {
        companyId_month_year: {
          companyId: company.id,
          month: m,
          year: 2026,
        },
      },
      update: {},
      create: {
        companyId: company.id,
        month: m,
        year: 2026,
        startDate: new Date(2026, m - 1, 1),
        endDate: new Date(2026, m, 0),
        status: m === 10 ? 'Paid' : 'Approved',
        totalGross: 320000,
        totalDeductions: 48500,
        totalNet: 271500,
        processedAt: new Date(),
      },
    });

    for (const email of Object.keys(employeesMap)) {
      const emp = employeesMap[email];
      const basic = emp.basicSalary;
      const hra = emp.hra;
      const conv = emp.conveyanceAllowance;
      const med = emp.medicalAllowance;
      const spec = emp.specialAllowance;
      const gross = basic + hra + conv + med + spec;
      const pf = Math.round(basic * 0.12);
      const esi = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
      const pt = 200;
      const tds = gross > 50000 ? Math.round(gross * 0.05) : 0;
      const ded = pf + esi + pt + tds;
      const net = gross - ded;

      await prisma.payslip.upsert({
        where: {
          employeeId_month_year: {
            employeeId: emp.id,
            month: m,
            year: 2026,
          },
        },
        update: {},
        create: {
          companyId: company.id,
          employeeId: emp.id,
          payrollPeriodId: period.id,
          month: m,
          year: 2026,
          basicSalary: basic,
          hra,
          conveyanceAllowance: conv,
          medicalAllowance: med,
          specialAllowance: spec,
          grossEarnings: gross,
          pfDeduction: pf,
          esiDeduction: esi,
          professionalTax: pt,
          tdsDeduction: tds,
          totalDeductions: ded,
          netSalary: net,
          paymentStatus: m === 10 ? 'Paid' : 'Pending',
          paymentDate: m === 10 ? new Date(2026, 10, 1) : null,
          paymentMode: 'BankTransfer',
          paymentReference: m === 10 ? `NEFT-MMA-202610${emp.employeeCode.slice(-3)}` : null,
        },
      });
    }
  }
  console.log(`Seeded Monthly Payroll Periods and Payslips.`);

  // 15. Recruitment Openings & Candidates
  let opening = await prisma.jobOpening.findFirst({ where: { companyId: company.id, code: 'MMA-JOB-001' } });
  if (!opening) {
    opening = await prisma.jobOpening.create({
      data: {
        companyId: company.id,
        code: 'MMA-JOB-001',
        title: 'Senior 5-Axis CNC Milling Programmer & Operator',
        departmentId: departments['PROD'].id,
        description: 'Set up, program, and operate Fanuc-controlled 5-axis machining center for aerospace and heavy components.',
        requirements: '5+ years experience with CAM programming and precision micrometers.',
        vacancies: 2,
        experienceYears: 5.0,
        status: 'Published',
      },
    });

    // Seed Candidates
    const cand1 = await prisma.candidate.create({
      data: {
        companyId: company.id,
        jobOpeningId: opening.id,
        fullName: 'Vikram Joshi',
        email: 'vikram.joshi.demo@gmail.com',
        phone: '+91 98234 11223',
        currentCompany: 'Precision Engineering Ltd',
        experienceYears: 6.0,
        expectedSalary: 45000,
        status: 'InterviewScheduled',
      },
    });

    await prisma.interview.create({
      data: {
        companyId: company.id,
        candidateId: cand1.id,
        jobOpeningId: opening.id,
        interviewerId: employeesMap['manager@maa-mahamaya.demo'].id,
        title: 'Technical Hands-On Machining Assessment',
        scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        status: 'Scheduled',
      },
    });
  }

  // 16. Purchase Requests
  let pr = await prisma.purchaseRequest.findFirst({ where: { companyId: company.id, prNumber: 'PR-2026-001' } });
  if (!pr) {
    pr = await prisma.purchaseRequest.create({
      data: {
        companyId: company.id,
        prNumber: 'PR-2026-001',
        departmentId: departments['INV'].id,
        requestedById: employeesMap['manager@maa-mahamaya.demo'].id,
        title: 'Reorder Seamless Steel Tubing St52.3 (Emergency Stock Replenishment)',
        totalEstimatedCost: 174000,
        status: 'PendingApproval',
      },
    });

    await prisma.approvalRequest.create({
      data: {
        companyId: company.id,
        type: 'PurchaseRequest',
        referenceId: pr.id,
        title: 'Purchase Request: Seamless Steel Tubing (₹174,000)',
        description: 'Emergency reorder to bring stock above critical 1200kg threshold.',
        requestedById: (await prisma.user.findFirst({ where: { email: 'manager@maa-mahamaya.demo' } })).id,
        status: 'Pending',
      },
    });
  }

  // 17. Safety Incident
  let safety = await prisma.safetyIncident.findFirst({ where: { companyId: company.id, referenceNo: 'SAFE-INC-001' } });
  if (!safety) {
    await prisma.safetyIncident.create({
      data: {
        companyId: company.id,
        referenceNo: 'SAFE-INC-001',
        reportedById: employeesMap['supervisor@maa-mahamaya.demo'].id,
        type: 'NearMiss',
        severity: 'Medium',
        location: 'Bay 1 Staging Area',
        description: 'Forklift reversing beeper failure near pedestrian walkway. Operator immediately ceased movement.',
        correctiveAction: 'Replaced acoustic reversing alarm buzzer and repainted pedestrian safety crossing boundaries.',
        status: 'Resolved',
        resolvedAt: new Date(),
      },
    });
  }

  // 18. Department Tasks
  let task = await prisma.task.findFirst({ where: { companyId: company.id, title: 'Calibrate CMM probe sensors' } });
  if (!task) {
    const mgrUser = await prisma.user.findFirst({ where: { email: 'manager@maa-mahamaya.demo' } });
    const empUser = await prisma.user.findFirst({ where: { email: 'employee@maa-mahamaya.demo' } });
    if (mgrUser && empUser) {
      await prisma.task.create({
        data: {
          companyId: company.id,
          createdById: mgrUser.id,
          assignedToId: empUser.id,
          departmentId: departments['PROD'].id,
          title: 'Calibrate CMM probe sensors',
          description: 'Perform ISO standard sphere calibration before running 150-shaft batch metrology.',
          priority: 'High',
          status: 'InProgress',
          dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    }
  }

  // 19. Company Announcements
  let ann = await prisma.announcement.findFirst({ where: { companyId: company.id } });
  if (!ann) {
    await prisma.announcement.create({
      data: {
        companyId: company.id,
        title: 'Plant Shift Timings & Biometric Compliance Reminder',
        content: 'All morning shift personnel are advised to punch in at or before 06:00 AM. Overtime approvals must be pre-sanctioned by shift supervisors.',
        category: 'Operational',
        isPublished: true,
      },
    });
  }

  console.log('✅ SEEDING COMPLETE! Maa Mahamaya Enterprise FactoryOS AI ready for demonstration.');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
