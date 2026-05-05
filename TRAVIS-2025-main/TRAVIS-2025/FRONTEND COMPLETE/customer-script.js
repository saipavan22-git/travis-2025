// Get customer data from localStorage or URL parameters
let currentCustomer = null;

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
    // Get customer data from localStorage
    const customerData = localStorage.getItem('currentCustomer');
    if (customerData) {
        currentCustomer = JSON.parse(customerData);
        updateCustomerName();
    } else {
        // Fallback to URL parameters
        const urlParams = new URLSearchParams(window.location.search);
        const customerName = urlParams.get('name');
        if (customerName) {
            currentCustomer = { name: customerName };
            updateCustomerName();
        }
    }
    pollAgentMessages();
    // Display welcome message in chatbox with customer id
    if (currentCustomer && currentCustomer.customerId) {
        addMessage(`Welcome, ID: ${currentCustomer.customerId}!`, 'bot');
    } else {
        addMessage('Welcome!', 'bot');
    }
});

function updateCustomerName(){
    const nameElement = document.getElementById('user-name');
    if (currentCustomer && currentCustomer.customerId) {
        // Show customer id in welcome text
        nameElement.textContent = `Welcome, ${currentCustomer.customerId}!`;
    }
}

// Logout function
function logout() {
    localStorage.removeItem('currentCustomer');
    window.location.href = 'index.html';
}

// Quick action functions
function showFeature(feature) {
    const messages = {
        balance: 'Your current balance is ₹25,000.00',
        transfer: 'Transfer money feature will be available soon.',
        statements: 'Your monthly statements are being prepared.',
        payments: 'Bill payment feature will be available soon.'
    };
    
    alert(messages[feature] || 'This feature is coming soon!');
}

// Chatbot functionality
let isChatOpen = false;
let recognition = null;

// Initialize speech recognition
if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
    recognition = new (window.SpeechRecognition || window.webkitSpeechRecognition)();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    
    recognition.onresult = function(event) {
        const transcript = event.results[0][0].transcript;
        document.getElementById('chat-input').value = transcript;
    };
    
    recognition.onerror = function(event) {
        console.error('Speech recognition error:', event.error);
        alert('Speech recognition failed. Please try typing your message.');
    };
}

function toggleChatbot() {
    const chatWindow = document.getElementById('chat-window');
    isChatOpen = !isChatOpen;
    
    if (isChatOpen) {
        chatWindow.classList.add('active');
    } else {
        chatWindow.classList.remove('active');
    }
}

function handleChatInput(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

// === [START] CUSTOMER QUERY TRACKING ===
let customerQueryCount = 0;
let connectedToAgent = false;
let awaitingAgentMessage = false;
function showAgentContactPrompt() {
    const box = document.getElementById('agent-contact-box');
    const content = document.getElementById('agent-contact-content');
    box.style.display = 'block';
    content.innerHTML = `
        <p>Would you like to connect to an agent via <b>Contact</b> or <b>Message</b>?</p>
        <div style="margin-top:1rem; display:flex; gap:1rem;">
            <button id="contact-agent-btn" style="background:#27ae60; color:#fff; border:none; border-radius:5px; padding:0.5rem 1.2rem; cursor:pointer;">Contact</button>
            <button id="message-agent-btn" style="background:#2980b9; color:#fff; border:none; border-radius:5px; padding:0.5rem 1.2rem; cursor:pointer;">Message</button>
        </div>
    `;
    setTimeout(() => {
        document.getElementById('contact-agent-btn').onclick = function() {
            // Generate a single random mobile number
            let number = '9' + Math.floor(100000000 + Math.random() * 900000000).toString();
            content.innerHTML = `<p>Please call this number to contact an agent:</p><div style='font-size:1.5rem; font-weight:bold; color:#27ae60; margin:1rem 0;'>${number}</div>`;
        };
        document.getElementById('message-agent-btn').onclick = function() {
            box.style.display = 'none';
            connectedToAgent = true;
            addMessage('Connected to the agent. Ask your query.', 'bot');
            awaitingAgentMessage = true;
        };
    }, 100);
}

let chatPollingInterval = null;

function getChatKey() {
    return currentCustomer && currentCustomer.name ? `chat_${currentCustomer.name}` : 'chat_Customer';
}

function sendMessage() {
    const input = document.getElementById('chat-input');
    const message = input.value.trim();
    if (message === '') return;
    addMessage(message, 'user');
    input.value = '';
    if (connectedToAgent && awaitingAgentMessage) {
        // Send message to agent dashboard
        localStorage.setItem('customerToAgentMessage', JSON.stringify({
            name: currentCustomer && currentCustomer.name ? currentCustomer.name : 'Customer',
            text: message,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }));
        localStorage.setItem('customerToAgentMessageFlag', '1');
        awaitingAgentMessage = false;
        addMessage('Your message has been sent to the agent. Please wait for a response.', 'bot');
        return;
    }
    customerQueryCount++;
    if (customerQueryCount === 5) {
        setTimeout(showAgentContactPrompt, 1200);
        return;
    }
    // Always give the same default response
    setTimeout(() => {
        addMessage('Thank you for your message. How else can I help you?', 'bot');
    }, 1000);
}

function addMessage(text, sender) {
    const messagesContainer = document.getElementById('chat-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}-message`;
    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    messageDiv.innerHTML = `
        <div class="message-avatar">${sender === 'bot' ? '💬' : 'U'}</div>
        <div class="message-content">
            <p>${text}</p>
            <span class="message-time">${currentTime}</span>
        </div>
    `;
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function pollAgentMessages() {
    if (!currentCustomer || !currentCustomer.name) return;
    const chatKey = getChatKey();
    let lastLength = 0;
    chatPollingInterval = setInterval(() => {
        const chat = JSON.parse(localStorage.getItem(chatKey) || '[]');
        if (chat.length > lastLength) {
            for (let i = lastLength; i < chat.length; i++) {
                const msg = chat[i];
                if (msg.sender === 'agent') {
                    addMessage(msg.text, 'agent');
                }
            }
            lastLength = chat.length;
        }
    }, 1000);
}

function generateBotResponse(userMessage) {
    const message = userMessage.toLowerCase();
    
    // Simple response logic
    if (message.includes('hello') || message.includes('hi')) {
        return "Hello! How can I assist you with your banking needs today?";
    } else if (message.includes('balance') || message.includes('account')) {
        return "Your current account balance is ₹25,000.00. Would you like to know more about your transactions?";
    } else if (message.includes('transfer') || message.includes('send money')) {
        return "To transfer money, please use our mobile app or visit your nearest branch. I can help you with the process.";
    } else if (message.includes('statement') || message.includes('transaction')) {
        return "You can download your account statements from the dashboard or I can help you request one.";
    } else if (message.includes('password') || message.includes('reset')) {
        return "For password reset, please visit our website or call our customer service at 1800-VISTA-BANK.";
    } else if (message.includes('help') || message.includes('support')) {
        return "I'm here to help! You can ask me about account balance, transfers, statements, or any banking queries.";
    } else if (message.includes('thank')) {
        return "You're welcome! Is there anything else I can help you with?";
    } else {
        return "I understand you're asking about '" + userMessage + "'. Let me connect you with a customer service representative for better assistance.";
    }
}

function startSpeechRecognition() {
    if (!recognition) {
        alert('Speech recognition is not supported in your browser. Please type your message.');
        return;
    }
    
    try {
        recognition.start();
        const speechBtn = document.querySelector('.speech-btn');
        speechBtn.textContent = '🔴';
        speechBtn.style.background = '#e74c3c';
        
        setTimeout(() => {
            speechBtn.textContent = '🎤';
            speechBtn.style.background = '#3498db';
        }, 3000);
    } catch (error) {
        console.error('Speech recognition error:', error);
        alert('Speech recognition failed. Please try typing your message.');
    }
}

function handleFileUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Check file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
        alert('File size should be less than 5MB.');
        return;
    }
    
    // Check file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'text/plain'];
    if (!allowedTypes.includes(file.type)) {
        alert('Please upload only images (JPEG, PNG, GIF), PDF, or text files.');
        return;
    }
    
    // Add file message to chat
    const fileName = file.name;
    addMessage(`📎 Uploaded: ${fileName}`, 'user');
    
    // Simulate bot response
    setTimeout(() => {
        addMessage(`I've received your file "${fileName}". Our team will review it and get back to you soon.`, 'bot');
    }, 1000);
    
    // Clear the file input
    event.target.value = '';
}

// Add some sample messages on page load
document.addEventListener('DOMContentLoaded', function() {
    // Add a welcome message after a short delay
    setTimeout(() => {
        if (!isChatOpen) {
            const chatIcon = document.querySelector('.chatbot-icon');
            chatIcon.style.animation = 'pulse 2s infinite';
        }
    }, 3000);
});

// Add CSS animation for chat icon
const style = document.createElement('style');
style.textContent = `
    @keyframes pulse {
        0% { transform: scale(1); }
        50% { transform: scale(1.05); }
        100% { transform: scale(1); }
    }
`;
document.head.appendChild(style); 