from backend.semantic_search import get_best_answer
from backend.language import detect_language


# ✅ Define your test set
# Ideally load from CSV or JSON, here we define inline
test_data = [
    {
        "query": "What is a bank account?",
        "expected_answer": "A bank account is a deposit account held at a financial institution that allows a customer to store money and perform financial transactions."
    },
    {
        "query": "What are the benefits of using a debit card?",
        "expected_answer": "There are many benefits to using a debit card, such as the ability to withdraw cash from ATMs, make purchases online and in stores, and pay bills easily."
    },
    {
        "query": "How do I apply for a credit card?",
        "expected_answer": "To apply for a credit card, you need to contact your bank. Most banks allow you to apply for a credit card online or by visiting a bank branch."
    }
]

# ✅ Metric: Top-1 Accuracy
correct = 0
total = len(test_data)

for test in test_data:
    lang = detect_language(test["query"])
    result = get_best_answer(test["query"], source_lang=lang)
    predicted_answer = result["translated_answer"].strip().lower()
    expected_answer = test["expected_answer"].strip().lower()

    # Check if expected answer is in the predicted answer (loose match)
    if expected_answer in predicted_answer:
        correct += 1
    else:
        print("❌ Incorrect Match")
        print("Query:", test["query"])
        print("Expected:", expected_answer)
        print("Predicted:", predicted_answer)
        print("---")

accuracy = correct / total
print(f"\n✅ Top-1 Accuracy: {accuracy * 100:.2f}% ({correct}/{total})")
