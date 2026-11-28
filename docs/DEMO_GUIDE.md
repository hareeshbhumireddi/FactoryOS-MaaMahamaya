# Maa Mahamaya FactoryOS AI — Demonstration Guide

## 1. Starting the Application
```powershell
cd "C:\Users\HARI\OneDrive\Desktop\Maa Mahamaya FactoryOS"
npm run dev
```
Open `http://localhost:3000` in any web browser.

## 2. Demonstration Accounts
All accounts use the controlled synthetic password:
```
controlled-synthetic-password-2026
```

| Role | Email | Best Module to Test |
|---|---|---|
| **Company Admin** | `admin@maa-mahamaya.demo` | Executive Dashboard (`/app/dashboard`), Full ERP Control |
| **HR Admin** | `hr@maa-mahamaya.demo` | HRMS Center (`/app/hrms`), Employee Onboarding, Payroll |
| **Dept Manager** | `manager@maa-mahamaya.demo` | Manager Desk (`/app/manager`), Approvals Queue, Tasks |
| **Supervisor** | `supervisor@maa-mahamaya.demo` | Supervisor Desk (`/app/supervisor`), Production Output, Breakdown |
| **Employee** | `employee@maa-mahamaya.demo` | Employee Portal (`/app/portal`), Clock In/Out, Payslips |
| **Super Admin** | `superadmin@factoryos.demo` | Platform Administration |

## 3. Recommended 5-Minute Tour
1. **Public Website (`/`)**: View the image carousel, company history, interactive product catalogue, and manufacturing process.
2. **1-Click Sign In**: Click **Employee Portal** and use the quick-login pills to sign in as **Employee**.
3. **Employee Portal (`/app/portal`)**: Clock in, check your leave balance, and download your monthly salary payslip.
4. **HRMS (`/app/hrms`)**: Log in as **HR Admin**, onboard a new employee, copy the activation link, and run monthly payroll.
5. **AI Co-Pilot**: Open the floating assistant and ask *"Which raw materials are below reorder level?"*