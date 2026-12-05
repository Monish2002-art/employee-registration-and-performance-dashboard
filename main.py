import json
import os
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse


BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "employee_data.json"
HOST = "127.0.0.1"
PORT = 8000
DEPARTMENTS = {"engineer", "hr", "design", "product"}
VALID_ROLES = {"junior", "mid", "senior"}
TAX_RATE = 0.10


def load_employees():
    if DATA_FILE.exists():
        with DATA_FILE.open("r", encoding="utf-8") as data_file:
            data = json.load(data_file)
        if not isinstance(data, dict) or not all(isinstance(value, dict) for value in data.values()):
            raise ValueError(f"Employee data in {DATA_FILE} must be a JSON object of employee records.")
        return data

    return {
        "emp1": {
            "name": "arun",
            "id": 202,
            "department": "engineer",
            "designation": "software engineer",
            "role": "mid",
            "base_salary": 25000.0,
            "performance": 89,
            "annual_salary": 330000.0,
            "leave_balance": 15,
        }
    }


total_employees = load_employees()


def save_employees():
    temporary_file = DATA_FILE.with_suffix(".tmp")
    with temporary_file.open("w", encoding="utf-8") as data_file:
        json.dump(total_employees, data_file, indent=2)
    os.replace(temporary_file, DATA_FILE)


def employee_record(employee_key, details):
    return {"employee_id": employee_key, **details}


def performance_rating(score):
    if score >= 90:
        return "Outstanding"
    if score >= 75:
        return "Exceeds Expectations"
    if score >= 50:
        return "Meets Expectations"
    return "Needs Improvement"


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status
        self.message = message


class EmployeeHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def send_json(self, status, payload):
        response = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(response)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(response)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError as error:
            raise ApiError(400, "Invalid request body length.") from error
        if length <= 0 or length > 1_000_000:
            raise ApiError(400, "Request body must be between 1 byte and 1 MB.")
        try:
            body = json.loads(self.rfile.read(length))
        except (json.JSONDecodeError, UnicodeDecodeError) as error:
            raise ApiError(400, "Request body must be valid JSON.") from error
        if not isinstance(body, dict):
            raise ApiError(400, "Request body must be a JSON object.")
        return body

    def api_error(self, error):
        self.send_json(error.status, {"error": error.message})

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/employees":
            records = [
                employee_record(employee_key, details)
                for employee_key, details in total_employees.items()
            ]
            self.send_json(200, {"employees": records})
            return
        if path == "/api/health":
            self.send_json(200, {"status": "ok"})
            return
        if path.startswith("/api/"):
            self.api_error(ApiError(404, "API route not found."))
            return
        super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != "/api/employees":
            self.api_error(ApiError(404, "API route not found."))
            return
        try:
            payload = self.read_json()
            name = str(payload.get("name", "")).strip()
            employee_key = str(payload.get("employee_id", "")).strip()
            department = str(payload.get("department", "")).strip().lower()
            role = str(payload.get("role", "")).strip().lower()
            designation = str(payload.get("designation", "")).strip()
            try:
                base_salary = float(payload.get("base_salary"))
            except (TypeError, ValueError) as error:
                raise ApiError(400, "Enter a valid monthly salary.") from error

            if not name or not employee_key:
                raise ApiError(400, "Name and employee ID are required.")
            if len(name) > 80 or len(employee_key) > 30:
                raise ApiError(400, "Name must be 80 characters or fewer and ID 30 characters or fewer.")
            if employee_key in total_employees:
                raise ApiError(409, "That employee ID is already in use.")
            if department not in DEPARTMENTS:
                raise ApiError(400, "Choose a valid department.")
            if role not in VALID_ROLES:
                raise ApiError(400, "Choose a valid role.")
            if base_salary < 0:
                raise ApiError(400, "Monthly salary cannot be negative.")

            total_employees[employee_key] = {
                "name": name,
                "id": employee_key,
                "department": department,
                "designation": designation or department.title(),
                "role": role,
                "base_salary": base_salary,
                "performance": 0,
                "annual_salary": base_salary * 12,
                "leave_balance": 15,
            }
            save_employees()
            self.send_json(201, {"employee": employee_record(employee_key, total_employees[employee_key])})
        except ApiError as error:
            self.api_error(error)

    def do_PATCH(self):
        match = re.fullmatch(r"/api/employees/([^/]+)/(performance|leave|salary)", urlparse(self.path).path)
        if not match:
            self.api_error(ApiError(404, "API route not found."))
            return

        employee_key = unquote(match.group(1))
        action = match.group(2)
        if employee_key not in total_employees:
            self.api_error(ApiError(404, "Employee not found."))
            return

        try:
            payload = self.read_json()
            employee = total_employees[employee_key]
            if action == "performance":
                score = payload.get("performance")
                if isinstance(score, bool) or not isinstance(score, int) or not 0 <= score <= 100:
                    raise ApiError(400, "Performance score must be an integer from 0 to 100.")
                employee["performance"] = score
                employee["rating"] = performance_rating(score)
            elif action == "leave":
                days = payload.get("days")
                if isinstance(days, bool) or not isinstance(days, int) or days <= 0:
                    raise ApiError(400, "Leave days must be a positive whole number.")
                balance = employee.get("leave_balance", 15)
                if days > balance:
                    raise ApiError(400, "Insufficient leave balance.")
                employee["leave_balance"] = balance - days
            else:
                values = {}
                for field in ("bonus", "deductions", "overtime_hours"):
                    try:
                        values[field] = float(payload.get(field, 0))
                    except (TypeError, ValueError) as error:
                        raise ApiError(400, f"{field.replace('_', ' ').capitalize()} must be a number.") from error
                    if values[field] < 0:
                        raise ApiError(400, "Salary inputs cannot be negative.")

                base_salary = employee.get("base_salary", 0.0)
                overtime_pay = values["overtime_hours"] * 200.0
                gross_salary = base_salary + values["bonus"] + overtime_pay
                if values["deductions"] > gross_salary:
                    raise ApiError(400, "Deductions cannot be greater than gross salary.")
                taxable = gross_salary - values["deductions"]
                employee["bonus"] = values["bonus"] + overtime_pay
                employee["deductions"] = values["deductions"]
                employee["gross_salary"] = gross_salary
                employee["tax_amount"] = taxable * TAX_RATE
                employee["net_salary"] = taxable * (1 - TAX_RATE)

            save_employees()
            self.send_json(200, {"employee": employee_record(employee_key, employee)})
        except ApiError as error:
            self.api_error(error)

    def log_message(self, format_string, *args):
        print(f"{self.address_string()} - {format_string % args}")


def main():
    server = ThreadingHTTPServer((HOST, PORT), EmployeeHandler)
    print(f"Employee management dashboard running at http://localhost:{PORT}")
    print("Press Ctrl+C to stop the server.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down employee management dashboard.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
