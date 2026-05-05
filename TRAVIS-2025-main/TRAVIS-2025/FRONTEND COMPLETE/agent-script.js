// Dummy customer data
const customers = [];
let activeCustomerId = null;
let recognition = null;
let isListening = false;

// On load
window.addEventListener('DOMContentLoaded', function() {
    // Check for new customer message from localStorage
    const msgFlag = localStorage.getItem('customerToAgentMessageFlag');
    if (msgFlag === '1') {
        const msgData = JSON.parse(localStorage.getItem('customerToAgentMessage'));
        // Try to get username from localStorage 'currentCustomer'
        let customerUsername = null;
        try {
            const storedCustomer = JSON.parse(localStorage.getItem('currentCustomer'));
            if (storedCustomer && storedCustomer.username) {
                customerUsername = storedCustomer.username;
            }
        } catch (e) {}
        if (msgData && msgData.name && msgData.text) {
            // Use username if available, else fallback to name
            let displayName = customerUsername || msgData.name;
            let cust = customers.find(c => c.name === displayName);
            if (!cust) {
                cust = {
                    id: 'c' + (customers.length + 1),
                    name: displayName,
                    avatar: '👤',
                    lastMessage: msgData.text,
                    lastTime: msgData.time,
                    messages: [
                        { sender: 'customer', text: msgData.text, time: msgData.time }
                    ],
                    unread: 1
                };
                customers.push(cust);
            } else {
                cust.lastMessage = msgData.text;
                cust.lastTime = msgData.time;
                cust.messages.push({ sender: 'customer', text: msgData.text, time: msgData.time });
                cust.unread = (cust.unread || 0) + 1;
            }
            renderCustomerList();
        }
        // Clear the flag and message
        localStorage.removeItem('customerToAgentMessageFlag');
        localStorage.removeItem('customerToAgentMessage');
    }
    renderCustomerList();
    // Do not switch to any customer by default
    initializeSpeechRecognition();
    updateAgentName();
    const chatInput = document.getElementById('chat-input');
    if (chatInput && (window.SpeechRecognition || window.webkitSpeechRecognition)) {
        document.addEventListener('keydown', function(e) {
            if (document.activeElement === chatInput && e.code === 'Space' && !isListening) {
                e.preventDefault();
                if (recognition) {
                    recognition.start();
                }
            }
        });
    }
    // No customers to mark unread or set message index
    pollCustomerMessages();
});

function renderCustomerList() {
    const list = document.getElementById('customer-list');
    list.innerHTML = '';
    if (customers.length === 0) {
        const emptyMsg = document.createElement('li');
        emptyMsg.className = 'empty-list-msg';
        emptyMsg.textContent = 'No recent chats.';
        list.appendChild(emptyMsg);
        return;
    }
    customers.forEach(cust => {
        const li = document.createElement('li');
        li.className = cust.id === activeCustomerId ? 'active' : '';
        li.onclick = () => switchCustomer(cust.id);
        li.innerHTML = `
            <div class=\"customer-avatar\">${cust.avatar}</div>
            <div class=\"customer-info\">\n                <div class=\"customer-name\">${cust.name}</div>\n                <div class=\"customer-last-message\">${cust.lastMessage}</div>\n            </div>\n            <div class=\"customer-time\">${cust.lastTime}</div>\n            ${cust.unread > 0 ? `<span class='unread-badge'>${cust.unread}</span>` : ''}
        `;
        list.appendChild(li);
    });
}

function switchCustomer(id) {
    if (!id) return;
    activeCustomerId = id;
    renderCustomerList();
    const customer = customers.find(c => c.id === id);
    customer.unread = 0;
    customer.currentMsgIndex = -1;
    document.getElementById('active-customer-name').innerHTML = `<span class='chat-icon'>${customer.avatar}</span> ${customer.name}`;
    renderChatMessages(customer.messages);
    const lastMsg = [...customer.messages].reverse().find(m => m.sender === 'customer');
    if (lastMsg) {
        speak(`${customer.name} says: ${lastMsg.text}`);
    }
    updateContactButton();
}

function renderChatMessages(messages) {
    const chat = document.getElementById('chat-messages');
    chat.innerHTML = '';
    if (!messages || messages.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'empty-chat-msg';
        emptyMsg.textContent = 'No messages yet.';
        chat.appendChild(emptyMsg);
        return;
    }
    messages.forEach(msg => {
        const div = document.createElement('div');
        div.className = `message ${msg.sender}-message`;
        let avatar = '';
        if (msg.sender === 'agent') avatar = '<div class="message-avatar">👨‍💼</div>';
        if (msg.sender === 'customer') avatar = `<div class="message-avatar">${customers.find(c=>c.id===activeCustomerId).avatar}</div>`;
        div.innerHTML = `
            ${avatar}
            <div class="message-content">
                <p>${msg.text}</p>
                <span class="message-time">${msg.time}</span>
            </div>
        `;
        chat.appendChild(div);
    });
    chat.scrollTop = chat.scrollHeight;
}

function updateAgentName() {
(function () {
    // Inject / replace our style overrides
    const STYLE_ID = "agent‑speech‑style";
    let styleTag = document.getElementById(STYLE_ID);
    if (!styleTag) {
        styleTag = document.createElement("style");
        styleTag.id = STYLE_ID;
        document.head.appendChild(styleTag);
    }

    styleTag.textContent = `
    /* ——— Mic button tweaks ——— */
    .speech-icon-container {
        background: white !important;
        border: 2px solid #1abc9c !important;
        box-shadow: none !important;
        color: #1abc9c !important;
        padding: 0.6rem !important;
        border-radius: 12px !important;
        transition: all 0.2s ease;
    }

    .speech-icon svg {
        width: 20px !important;
        height: 20px !important;
    }

    .speech-text {
        font-size: 0.8rem !important;
        color: #1abc9c !important;
    }

    /* Listening (active) state */
    .speech-icon-container.listening {
        background: #ffecec !important;
        border-color: #e74c3c !important;
        color: #e74c3c !important;
    }

    /* ——— Chat panel width ——— */
    .chat-container {
        width: 500vw !important;
        max-width: 1100px !important;
        height: 1000vh;
    }`;

    // ‑‑‑ Global space‑bar shortcut (outside the text input) ‑‑‑
    // Only attach once
    if (!window.__speechSpaceHandlerAttached) {
        window.addEventListener("keydown", function (event) {
            if (
                event.code === "Space" &&
                !event.repeat &&
                document.activeElement.id !== "chat-input"
            ) {
                const speechBtn = document.querySelector(".speech-icon-container");
                if (speechBtn && typeof toggleSpeechRecognition === "function") {
                    event.preventDefault();
                    toggleSpeechRecognition();
                }
            }
        });
        window.__speechSpaceHandlerAttached = true;
    }
})();

}

function logout() {
    localStorage.removeItem('currentAgent');
    if ('speechSynthesis' in window) {
        const utter = new SpeechSynthesisUtterance('Logged out successfully.');
        window.speechSynthesis.speak(utter);
    }
    window.location.href = 'index.html';
}

function initializeSpeechRecognition() {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';
        recognition.onstart = function() {
            isListening = true;
            updateSpeechIcon(true);
        };
        recognition.onresult = function(event) {
            const transcript = event.results[0][0].transcript;
            document.getElementById('chat-input').value = transcript;
            sendMessage();
            isListening = false;
            updateSpeechIcon(false);
        };
        recognition.onerror = function(event) {
            alert('Speech recognition failed. Please try again.');
            isListening = false;
            updateSpeechIcon(false);
        };
        recognition.onend = function() {
            isListening = false;
            updateSpeechIcon(false);
        };
    }
}

function toggleSpeechRecognition() {
    if (!recognition) {
        alert('Speech recognition is not supported in your browser.');
        return;
    }
    if (isListening) {
        recognition.stop();
    } else {
        try {
            recognition.start();
        } catch (error) {
            alert('Speech recognition failed. Please try again.');
        }
    }
}

function updateSpeechIcon(listening) {
    const speechContainer = document.querySelector('.speech-icon-container');
    const speechText = document.querySelector('.speech-text');
    if (listening) {
        speechContainer.classList.add('listening');
        speechText.textContent = 'Listening...';
    } else {
        speechContainer.classList.remove('listening');
        speechText.textContent = 'Click to speak';
    }
}

function handleChatInput(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

function getChatKeyForAgent(customer) {
    return customer && customer.name ? `chat_${customer.name}` : 'chat_Customer';
}

function sendMessage() {
    const input = document.getElementById('chat-input');
    const message = input.value.trim();
    if (message === '') return;
    const now = new Date();
    const time = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
    const customer = customers.find(c => c.id === activeCustomerId);
    customer.messages.push({ sender: 'agent', text: message, time });
    customer.lastMessage = message;
    customer.lastTime = time;
    input.value = '';
    renderChatMessages(customer.messages);
    renderCustomerList();
    customer.agentQueryCount = (customer.agentQueryCount || 0) + 1;
    updateContactButton();
}

function pollCustomerMessages() {
    setInterval(() => {
        if (!activeCustomerId) return;
        const customer = customers.find(c => c.id === activeCustomerId);
        if (!customer) return;
        const chatKey = getChatKeyForAgent(customer);
        let chat = JSON.parse(localStorage.getItem(chatKey) || '[]');
        // Only add new customer messages
        let existingCount = customer.messages.filter(m => m.sender === 'customer').length;
        let newMsgs = chat.filter(m => m.sender === 'customer').slice(existingCount);
        if (newMsgs.length > 0) {
            newMsgs.forEach(msg => {
                customer.messages.push({ sender: 'customer', text: msg.text, time: msg.time });
            });
            renderChatMessages(customer.messages);
            renderCustomerList();
        }
    }, 1000);
}

function generateCustomerResponse(agentMessage) {
    const message = agentMessage.toLowerCase();
    if (message.includes('hello') || message.includes('hi')) {
        return "Hello! I need help with my account balance.";
    } else if (message.includes('balance') || message.includes('account')) {
        return "Yes, I'd like to know my current balance and recent transactions.";
    } else if (message.includes('transfer') || message.includes('send money')) {
        return "I want to transfer money to another account. How do I do that?";
    } else if (message.includes('statement') || message.includes('transaction')) {
        return "Can you help me download my monthly statement?";
    } else if (message.includes('password') || message.includes('reset')) {
        return "I forgot my password. How can I reset it?";
    } else if (message.includes('help') || message.includes('support')) {
        return "Thank you for your help! You've been very helpful.";
    } else {
        return "I understand. Can you please explain that in more detail?";
    }
}

// Quick action functions
function showCustomerInfo() {
    alert('Customer Information:\n\nName: John Doe\nAccount: 1234567890\nBalance: ₹25,000.00\nStatus: Active');
}

function showTransactions() {
    alert('Recent Transactions:\n\n1. ATM Withdrawal - ₹2,000 (Today)\n2. Online Payment - ₹1,500 (Yesterday)\n3. Salary Credit - ₹50,000 (2 days ago)');
}

function showSupport() {
    alert('Support Tools Available:\n\n• Account Verification\n• Transaction History\n• Password Reset\n• Card Blocking\n• Complaint Registration');
}

function showReports() {
    alert('Reports Available:\n\n• Daily Transaction Report\n• Monthly Statement\n• Customer Activity Report\n• Support Ticket Summary');
}

// Add some sample customer messages on page load
document.addEventListener('DOMContentLoaded', function() {
    // Simulate incoming customer message after a delay
    setTimeout(() => {
        addMessage("Hello! I need help with my account. Can someone assist me?", 'customer');
    }, 3000);
});

// --- Voice Synthesis Helper ---
function speak(text) {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel(); // Stop any ongoing speech
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1;
        utter.pitch = 1;
        utter.lang = 'en-US';
        window.speechSynthesis.speak(utter);
    }
}

// --- Announce unread messages ---
function announceUnreadMessages() {
    const unreadList = customers.filter(c => c.unread > 0);
    if (unreadList.length === 0) {
        speak('You have no unread messages.');
    } else {
        let msg = `You have ${unreadList.length} chats with unread messages. `;
        unreadList.forEach(c => {
            msg += `${c.name} has ${c.unread} unread message${c.unread > 1 ? 's' : ''}. `;
        });
        speak(msg);
    }
}

// --- Keyboard shortcut for voice (V key) ---
document.addEventListener('keydown', function(e) {
    if (e.key.toLowerCase() === 'v' && !e.repeat && document.activeElement.id !== 'chat-input') {
        announceUnreadMessages();
    }
});

// --- Key navigation for messages and customers ---
document.addEventListener('keydown', function(e) {
    if (document.activeElement.id === 'chat-input') return;
    // Next customer message (N)
    if (e.key.toLowerCase() === 'n') {
        readNextCustomerMessage();
    }
    // Previous customer message (P)
    if (e.key.toLowerCase() === 'p') {
        readPrevCustomerMessage();
    }
    // Next customer (ArrowDown or J)
    if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'j') {
        moveCustomer(1);
    }
    // Previous customer (ArrowUp or K)
    if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'k') {
        moveCustomer(-1);
    }
    // Logout (Escape)
    if (e.key === 'Escape') {
        logout();
    }
});

function readNextCustomerMessage() {
    const customer = customers.find(c => c.id === activeCustomerId);
    const msgs = customer.messages.filter(m => m.sender === 'customer');
    if (msgs.length === 0) return;
    customer.currentMsgIndex = Math.min(customer.currentMsgIndex + 1, msgs.length - 1);
    const msg = msgs[customer.currentMsgIndex];
    if (msg) speak(`${customer.name} says: ${msg.text}`);
}

function readPrevCustomerMessage() {
    const customer = customers.find(c => c.id === activeCustomerId);
    const msgs = customer.messages.filter(m => m.sender === 'customer');
    if (msgs.length === 0) return;
    customer.currentMsgIndex = Math.max(customer.currentMsgIndex - 1, 0);
    const msg = msgs[customer.currentMsgIndex];
    if (msg) speak(`${customer.name} says: ${msg.text}`);
}

function moveCustomer(direction) {
    const idx = customers.findIndex(c => c.id === activeCustomerId);
    let newIdx = idx + direction;
    if (newIdx < 0) newIdx = customers.length - 1;
    if (newIdx >= customers.length) newIdx = 0;
    switchCustomer(customers[newIdx].id);
}

// --- Contact button logic ---
function updateContactButton() {
    let btn = document.getElementById('contact-btn');
    if (!btn) {
        btn = document.createElement('button');
        btn.id = 'contact-btn';
        btn.className = 'contact-btn';
        btn.textContent = 'Contact';
        btn.style.marginLeft = '1rem';
        btn.onclick = showContactPopup;
        const userInfo = document.querySelector('.user-info');
        if (userInfo) userInfo.appendChild(btn);
    }
    const customer = customers.find(c => c.id === activeCustomerId);
    btn.style.display = (customer.agentQueryCount >= 5) ? 'inline-block' : 'none';
}

function showContactPopup() {
    const customer = customers.find(c => c.id === activeCustomerId);
    let popup = document.getElementById('contact-popup');
    if (!popup) {
        popup = document.createElement('div');
        popup.id = 'contact-popup';
        popup.className = 'contact-popup';
        popup.innerHTML = `
            <div class='popup-content'>
                <h3>Contact Info</h3>
                <p>Name: ${customer.name}</p>
                <p>Contact: 9876543210</p>
                <button id='open-customer-dashboard'>Open Customer Dashboard</button>
                <button id='close-popup'>Close</button>
            </div>
        `;
        document.body.appendChild(popup);
        document.getElementById('close-popup').onclick = () => popup.remove();
        document.getElementById('open-customer-dashboard').onclick = () => {
            window.open('customer-dashboard.html', '_blank');
        };
    } else {
        popup.style.display = 'block';
    }
} 