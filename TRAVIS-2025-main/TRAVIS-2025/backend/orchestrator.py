from backend.language import translate_text

class OrchestratorAgent:
    # Phrases that imply transaction intent (NOT just the word "debit" or "credit")
    transactional_phrases = [
        "transaction history",
        "last transaction",
        "recent transactions",
        "show my transactions",
        "credit card transaction",
        "debit card transaction",
        "card statement",
        "account activity",
        "monthly statement",
        "monthly spending",
        "spending details"
    ]

    def is_transactional(self, query, lang='auto'):
        translated = translate_text(query, source=lang, target='en').lower()
        
        # DEBUG: Optional print to verify logic
        print("🔍 Checking if transactional:", translated)
        
        return any(phrase in translated for phrase in self.transactional_phrases)

    def orchestrate_transaction(self, query, lang='auto', customer_id=None, transaction_month=None):
        translated = translate_text(query, source=lang, target='en')
        if "credit" in translated:
            from backend.credit_agent import handle_credit_query
            return handle_credit_query(customer_id, transaction_month)
        elif "debit" in translated:
            from backend.debit_agent import handle_debit_query
            return handle_debit_query(customer_id, transaction_month)
        else:
            return translate_text("Could not identify transaction type. Please clarify.", source='en', target=lang)

orchestrator_agent = OrchestratorAgent()
