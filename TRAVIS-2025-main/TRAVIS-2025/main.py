from backend.language import detect_language
from backend.semantic_search import get_best_answer
from backend.orchestrator import orchestrator_agent

response_count = 0

while True:
    user_query = input("\nAsk a banking question (or type 'exit'): ")
    if user_query.lower() == 'exit':
        break

    lang = detect_language(user_query)

    #  Orchestrator ONLY activated for real transactional intent
    if orchestrator_agent.is_transactional(user_query, lang):
        print("[Orchestrator AI Agent Activated]")
        customer_id = input("Please enter your Customer ID: ")
        transaction_month = input("Please enter the transaction month (e.g., 2024-05): ")
        print(orchestrator_agent.orchestrate_transaction(user_query, lang, customer_id, transaction_month))
    else:
        result = get_best_answer(user_query, source_lang=lang)
        print("\nTranslated Query (EN):", result['translated_question'])
        print("Matched Question:", result['matched_dataset_question'])
        print("Answer:", result['translated_answer'])

    response_count += 1

    if response_count >= 5:
        print("\n🔔 You have reached the limit. Connecting you to a live service agent soon...")
        break
