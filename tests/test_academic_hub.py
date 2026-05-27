import sys
import builtins

# Reconfigure stdout/stderr to handle UTF-8 printing safely on Windows
sys.stdout.reconfigure(encoding='utf-8')
sys.stderr.reconfigure(encoding='utf-8')

# Pre-defined test inputs to simulate user interaction with academic_hub
mock_inputs = [
    # --- TEST 1: GPA Wizard ---
    "CSE-AI",     # Department
    "BTech",      # Degree
    "1",          # Semester 1
    "8.5",        # Target SGPA
    "O",          # Grade for MTHS101: Mathematics-I (Credits: 4)
    "A+",         # Grade for PHYS101: Physics-I (Credits: 5)
    "A",          # Grade for TCAS102: Workshop Practice & IDEA Lab (Credits: 5)
    "",           # Grade for ISCS101 (skip -> unknown)
    "",           # Grade for HSSS101 (skip -> unknown)
    "",           # Grade for UHVS101 (skip -> unknown)
    
    # --- TEST 2: Smart Study Calendar Planner ---
    "CSE-AI",     # Department
    "BTech",      # Degree
    "1",          # Semester 1
    "5",          # 5 days left before exams
    
    # --- TEST 3: Syllabus Chatbot ---
    "What is the course code for Programming & Computing (C & Unix) and its credits?", # Query
    "exit"        # Exit chatbot portal
]

def mock_input(prompt=""):
    print(prompt, end="")
    if not mock_inputs:
        print("exit")
        return "exit"
    val = mock_inputs.pop(0)
    print(val)
    return val

# Override the built-in input function
builtins.input = mock_input

print("Starting automated function-level test of academic_hub.py...\n")

# Import academic_hub
import academic_hub

print("\n=========================================")
print("🧪 TESTING FEATURE 1: GPA Predictor Wizard")
print("=========================================")
academic_hub.run_gpa_wizard()

print("\n=========================================")
print("🧪 TESTING FEATURE 2: Smart Study Calendar")
print("=========================================")
academic_hub.generate_study_calendar()

print("\n=========================================")
print("🧪 TESTING FEATURE 3: Syllabus Chatbot Portal")
print("=========================================")
academic_hub.chat_with_assistant()

print("\n=========================================")
print("🎉 ALL TESTS EXECUTED SUCCESSFULLY!")
print("=========================================")
