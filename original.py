print("welcome to employee management and employee registration portal!!!!!!!")
print("1.Employee Registration")
print("2.Salary calculator")
print("3.Performance Evaluation")
print("4.Leave Management")
print("5.Employee Dashboard")
print("6.Exit the portal")

total_employees = {}
employees = []

departments = {"engineer", "hr", "design", "product"}
valid_roles = {"junior", "mid", "senior"}
tax_rate = 0.10

# dummy data
total_employees["emp1"] = {
    "name": "arun",
    "id": 202,
    "department": "engineer",
    "designation": "software engineer",
    "role": "mid",
    "base_salary": 25000,
    "performance": 89,
    "annual_salary": 330000,
}
employees.append("emp1")

try:
    choice = int(input("enter what you want to do(1-6):"))
except ValueError:
    print("Please enter a valid number between 1 and 6.")
    choice = 0

if choice == 1:
    # Employee Registration
    print("---employee registration---")
    employee_name = input("enter the name:").strip()
    employee_id = input("enter the id(eg:emp1,emp2,...):").strip()
    employee_department = input("enter the department:").strip().lower()
    employee_role = input("enter your role (junior/mid/senior):").strip().lower()

    if not employee_name or not employee_id or not employee_department or not employee_role:
        print("this field should not be empty")
    elif employee_id in total_employees or employee_id in employees:
        print("id already exists")
    elif employee_department not in departments:
        print("error, check the department correctly")
    elif employee_role not in valid_roles:
        print("enter the role correctly!!")
    else:
        try:
            base_salary = float(input("enter base monthly salary:"))
            if base_salary < 0:
                print("Salary cannot be negative.")
                base_salary = None
        except ValueError:
            print("Invalid salary amount.")
            base_salary = None

        if base_salary is not None:
            total_employees[employee_id] = {
                "name": employee_name,
                "id": employee_id,
                "department": employee_department,
                "designation": employee_department,
                "role": employee_role,
                "base_salary": base_salary,
                "performance": 0,
                "annual_salary": base_salary * 12,
            }
            employees.append(employee_id)

            print("details added successfully")
            print("------employee details------")
            print("employee name:", employee_name)
            print("employee id:", employee_id)
            print("employee department:", employee_department)
            print("employee role:", employee_role)
            print("base salary:", base_salary)
            print("----------------------------------")

elif choice == 2:
    # Salary calculator
    print("welcome to salary calculator")
    employee_id = input("enter your emp id:").strip()
    if employee_id not in total_employees:
        print("error not found")
    else:
        emp = total_employees[employee_id]
        try:
            bonus = float(input("Enter Bonus Amount: "))
            deductions = float(input("Enter Deductions Amount: "))
            overtime_hours = float(input("Enter Overtime Hours: "))
        except ValueError:
            print("Error: Please enter valid numeric values.")
        else:
            if bonus < 0 or deductions < 0 or overtime_hours < 0:
                print("Error: Values cannot be negative.")
            else:
                base_salary = emp.get("base_salary", emp.get("salary", 0.0))
                overtime_pay = overtime_hours * 200.0
                gross_salary = base_salary + bonus + overtime_pay

                if deductions > gross_salary:
                    print("Error: Deductions cannot be greater than gross salary.")
                else:
                    taxable = gross_salary - deductions
                    tax_amount = taxable * tax_rate
                    net_salary = taxable - tax_amount

                    emp["bonus"] = bonus + overtime_pay
                    emp["deductions"] = deductions
                    emp["net_salary"] = net_salary

                    print("Base Salary :", base_salary)
                    print("Bonus + OT  :", emp["bonus"])
                    print("Gross Salary:", gross_salary)
                    print("Tax Deducted:", tax_amount)
                    print("Net Salary  :", net_salary)

elif choice == 6:
    print("Exiting the portal. Goodbye!")
elif 1 <= choice <= 5:
    print("This menu option is not implemented yet.")
