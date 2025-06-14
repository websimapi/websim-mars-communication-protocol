class MarsComm {
    constructor() {
        this.room = null;
        this.currentScreen = 'loading-screen';
        this.messageData = null;
        this.conversationHistory = [];
        this.currentMessage = null;
        this.isTransmitting = false;
        this.isReceiving = false;
        this.transmissionSpeed = 1000; // Base speed in ms
        
        this.init();
    }

    async init() {
        // Initialize WebSocket connection
        try {
            this.room = new WebsimSocket();
            await this.room.initialize();
            this.setupEventListeners();
            this.setupRoomEvents();
            
            // Simulate loading
            setTimeout(() => {
                this.showScreen('main-screen');
                this.updateConnectionStatus(true);
                this.logActivity('system', 'Quantum entanglement established');
            }, 3000);
            
        } catch (error) {
            console.error('Failed to initialize connection:', error);
            this.updateConnectionStatus(false);
        }
    }

    setupEventListeners() {
        // Navigation
        document.getElementById('compose-btn').onclick = () => this.showScreen('compose-screen');
        document.getElementById('inbox-btn').onclick = () => this.showScreen('inbox-screen');
        document.getElementById('back-to-main').onclick = () => this.showScreen('main-screen');
        document.getElementById('back-to-main-inbox').onclick = () => this.showScreen('main-screen');
        document.getElementById('back-to-inbox').onclick = () => this.showScreen('inbox-screen');
        document.getElementById('back-to-inbox-msg').onclick = () => this.showScreen('inbox-screen');

        // Message composition
        document.getElementById('send-compose').onclick = () => this.sendComposeMessage();
        document.getElementById('compose-input').onkeypress = (e) => {
            if (e.key === 'Enter') this.sendComposeMessage();
        };
        document.getElementById('finalize-message').onclick = () => this.finalizeMessage();

        // Message interpretation
        document.getElementById('send-message-query').onclick = () => this.sendMessageQuery();
        document.getElementById('message-input').onkeypress = (e) => {
            if (e.key === 'Enter') this.sendMessageQuery();
        };

        // Message actions
        document.getElementById('reply-btn').onclick = () => this.replyToMessage();
        document.getElementById('archive-btn').onclick = () => this.archiveMessage();
    }

    setupRoomEvents() {
        this.room.subscribePresence((presence) => {
            this.updatePeerCount();
        });

        this.room.subscribeRoomState((roomState) => {
            this.handleRoomStateUpdate(roomState);
        });

        this.room.onmessage = (event) => {
            this.handleRoomMessage(event.data);
        };

        // Handle transmission requests
        this.room.subscribePresenceUpdateRequests((request, fromClientId) => {
            if (request.type === 'transmission_start') {
                this.handleIncomingTransmission(request, fromClientId);
            }
        });
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenId).classList.add('active');
        this.currentScreen = screenId;

        // Screen-specific initialization
        if (screenId === 'inbox-screen') {
            this.loadInbox();
        }
    }

    updateConnectionStatus(connected) {
        const indicator = document.getElementById('status-indicator');
        const text = document.getElementById('status-text');
        
        if (connected) {
            indicator.className = 'connected';
            text.textContent = 'Connected';
            indicator.textContent = '●';
        } else {
            indicator.className = 'disconnected';
            text.textContent = 'Disconnected';
            indicator.textContent = '●';
        }
    }

    updatePeerCount() {
        const count = Object.keys(this.room.peers || {}).length;
        document.getElementById('peer-count').textContent = count;
    }

    logActivity(type, message) {
        const logEntries = document.querySelector('.log-entries');
        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        const timestamp = new Date().toLocaleTimeString();
        entry.textContent = `[${timestamp}] ${message}`;
        logEntries.appendChild(entry);
        logEntries.scroll Top = logEntries.scrollHeight;
    }

    async sendComposeMessage() {
        const input = document.getElementById('compose-input');
        const message = input.value.trim();
        
        if (!message) return;

        // Add user message to chat
        this.addChatMessage('compose-chat', message, 'user');
        input.value = '';

        // Add to conversation history
        this.conversationHistory.push({
            role: 'user',
            content: message
        });

        try {
            const response = await websim.chat.completions.create({
                messages: [
                    {
                        role: 'system',
                        content: `You are a helpful AI assistant helping someone compose an interplanetary message. 
                        Your job is to help them refine their thoughts, ask clarifying questions, and build up a comprehensive message.
                        When they seem ready to send (they say "send", "transmit", or similar), respond with "READY_TO_SEND" followed by a JSON structure containing:
                        {
                            "summary": "Brief summary of the message",
                            "content": "Full detailed message content",
                            "tone": "emotional tone (casual, formal, urgent, etc.)",
                            "topics": ["array", "of", "main", "topics"],
                            "context": "any relevant context or background",
                            "urgency": "low|medium|high",
                            "sender_notes": "any special notes from the sender"
                        }`
                    },
                    ...this.conversationHistory.slice(-10)
                ]
            });

            if (response.content.includes('READY_TO_SEND')) {
                const jsonMatch = response.content.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    this.messageData = JSON.parse(jsonMatch[0]);
                    this.updateMessagePreview();
                    this.addChatMessage('compose-chat', 'Perfect! I\'ve prepared your message for transmission. Review the summary and click "Transmit Message" when ready.', 'ai');
                } else {
                    this.addChatMessage('compose-chat', response.content, 'ai');
                }
            } else {
                this.addChatMessage('compose-chat', response.content, 'ai');
            }

            this.conversationHistory.push({
                role: 'assistant',
                content: response.content
            });

        } catch (error) {
            console.error('Error with AI response:', error);
            this.addChatMessage('compose-chat', 'Communication error with AI assistant. Please try again.', 'ai');
        }
    }

    addChatMessage(containerId, message, type) {
        const chatWindow = document.getElementById(containerId);
        const messageDiv = document.createElement('div');
        messageDiv.className = type === 'user' ? 'user-message' : 'ai-message';
        messageDiv.innerHTML = `<p>${message}</p>`;
        chatWindow.appendChild(messageDiv);
        chatWindow.scrollTop = chatWindow.scrollHeight;
    }

    updateMessagePreview() {
        const summaryBox = document.getElementById('message-summary');
        const finalizeBtn = document.getElementById('finalize-message');
        
        if (this.messageData) {
            summaryBox.innerHTML = `
                <h4>Message Summary</h4>
                <p><strong>Topics:</strong> ${this.messageData.topics.join(', ')}</p>
                <p><strong>Tone:</strong> ${this.messageData.tone}</p>
                <p><strong>Urgency:</strong> ${this.messageData.urgency}</p>
                <p><strong>Summary:</strong> ${this.messageData.summary}</p>
            `;
            finalizeBtn.disabled = false;
        }
    }

    async finalizeMessage() {
        if (!this.messageData) return;

        // Add sender information
        const senderInfo = this.room.peers[this.room.clientId];
        this.messageData.sender = {
            id: this.room.clientId,
            username: senderInfo.username,
            avatarUrl: senderInfo.avatarUrl,
            timestamp: Date.now()
        };

        this.showScreen('transmission-screen');
        await this.startTransmission();
    }

    async startTransmission() {
        this.isTransmitting = true;
        
        // Calculate transmission parameters
        const delay = this.calculateTransmissionDelay();
        const totalPackets = this.calculatePacketCount();
        const packetDelay = delay / totalPackets;

        document.getElementById('total-packets').textContent = totalPackets;
        document.getElementById('time-remaining').textContent = this.formatTime(delay);

        this.logActivity('transmission', `Starting transmission - ${totalPackets} packets over ${this.formatTime(delay)}`);

        // Split message into packets
        const messageJson = JSON.stringify(this.messageData);
        const packets = this.splitIntoPackets(messageJson, totalPackets);

        // Notify other clients about incoming transmission
        const transmissionId = `transmission_${Date.now()}`;
        Object.keys(this.room.peers).forEach(peerId => {
            if (peerId !== this.room.clientId) {
                this.room.requestPresenceUpdate(peerId, {
                    type: 'transmission_start',
                    transmissionId,
                    totalPackets,
                    estimatedTime: delay,
                    sender: this.messageData.sender
                });
            }
        });

        // Send packets with delay
        for (let i = 0; i < packets.length; i++) {
            await new Promise(resolve => setTimeout(resolve, packetDelay));
            
            // Update progress
            const progress = ((i + 1) / totalPackets) * 100;
            document.getElementById('transmission-progress').style.width = `${progress}%`;
            document.getElementById('packets-sent').textContent = i + 1;
            
            const remainingTime = delay - ((i + 1) * packetDelay);
            document.getElementById('time-remaining').textContent = this.formatTime(remainingTime);

            // Add packet to visualization
            this.addPacketToVisualization();

            // Send packet to room state
            this.room.updateRoomState({
                [`transmission_${transmissionId}_packet_${i}`]: {
                    data: packets[i],
                    index: i,
                    timestamp: Date.now()
                }
            });

            // Log packet
            this.addPacketLog(`Packet ${i + 1}/${totalPackets} transmitted - ${packets[i].length} bytes`);
        }

        this.isTransmitting = false;
        this.logActivity('transmission', 'Transmission complete');
        
        setTimeout(() => {
            this.showScreen('main-screen');
        }, 2000);
    }

    handleIncomingTransmission(request, fromClientId) {
        // Add to inbox as receiving
        this.addIncomingMessage(request, true);
        this.logActivity('system', `Incoming transmission from ${request.sender.username}`);
    }

    calculateTransmissionDelay() {
        // Random delay between 3-22 minutes (in milliseconds)
        const minDelay = 3 * 60 * 1000; // 3 minutes
        const maxDelay = 22 * 60 * 1000; // 22 minutes
        return Math.random() * (maxDelay - minDelay) + minDelay;
    }

    calculatePacketCount() {
        if (!this.messageData) return 10;
        const messageSize = JSON.stringify(this.messageData).length;
        // Simulate packet size constraints
        return Math.max(10, Math.ceil(messageSize / 100));
    }

    splitIntoPackets(data, packetCount) {
        const packets = [];
        const chunkSize = Math.ceil(data.length / packetCount);
        
        for (let i = 0; i < data.length; i += chunkSize) {
            packets.push(data.slice(i, i + chunkSize));
        }
        
        return packets;
    }

    addPacketToVisualization() {
        const container = document.getElementById('data-packets');
        const packet = document.createElement('div');
        packet.className = 'packet';
        packet.style.animationDelay = `${Math.random() * 0.5}s`;
        container.appendChild(packet);

        // Remove after animation
        setTimeout(() => {
            container.removeChild(packet);
        }, 3000);
    }

    addPacketLog(text) {
        const logContainer = document.getElementById('packet-details');
        const entry = document.createElement('div');
        entry.className = 'packet-entry';
        entry.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
        logContainer.appendChild(entry);
        logContainer.scrollTop = logContainer.scrollHeight;
    }

    formatTime(milliseconds) {
        const minutes = Math.floor(milliseconds / 60000);
        const seconds = Math.floor((milliseconds % 60000) / 1000);
        return `${minutes}m ${seconds}s`;
    }

    handleRoomStateUpdate(roomState) {
        // Check for incoming transmission packets
        Object.keys(roomState).forEach(key => {
            if (key.startsWith('transmission_') && key.includes('_packet_')) {
                this.handleIncomingPacket(key, roomState[key]);
            }
        });
    }

    handleIncomingPacket(key, packetData) {
        // Extract transmission ID from key
        const parts = key.split('_');
        const transmissionId = parts[1];
        
        // This is a simplified version - in a real implementation,
        // you'd need to collect all packets and reconstruct the message
        console.log('Received packet:', key, packetData);
    }

    loadInbox() {
        const messageList = document.getElementById('message-list');
        
        // For demo purposes, show any stored messages
        // In a real implementation, this would load from the room state
        const messages = this.getStoredMessages();
        
        if (messages.length === 0) {
            messageList.innerHTML = `
                <div class="no-messages">
                    <p>🛰️ Scanning for incoming transmissions...</p>
                    <p>No messages detected</p>
                </div>
            `;
        } else {
            messageList.innerHTML = messages.map(msg => `
                <div class="message-item" onclick="marsComm.openMessage('${msg.id}')">
                    <h4>From: ${msg.sender.username}</h4>
                    <div class="message-meta">
                        Received: ${new Date(msg.timestamp).toLocaleString()}
                        • Urgency: ${msg.urgency}
                    </div>
                    <p>${msg.summary}</p>
                </div>
            `).join('');
        }
    }

    addIncomingMessage(transmissionData, isReceiving = false) {
        const messages = this.getStoredMessages();
        const messageItem = {
            id: `msg_${Date.now()}`,
            ...transmissionData,
            isReceiving
        };
        messages.push(messageItem);
        localStorage.setItem('mars_messages', JSON.stringify(messages));
        
        if (this.currentScreen === 'inbox-screen') {
            this.loadInbox();
        }
    }

    getStoredMessages() {
        try {
            return JSON.parse(localStorage.getItem('mars_messages') || '[]');
        } catch {
            return [];
        }
    }

    openMessage(messageId) {
        const messages = this.getStoredMessages();
        const message = messages.find(m => m.id === messageId);
        
        if (!message) return;
        
        this.currentMessage = message;
        document.getElementById('sender-name').textContent = message.sender.username;
        
        this.showScreen('message-screen');
        this.initializeMessageInterpretation();
    }

    async initializeMessageInterpretation() {
        if (!this.currentMessage) return;

        const chatWindow = document.getElementById('message-chat');
        chatWindow.innerHTML = '';

        try {
            const response = await websim.chat.completions.create({
                messages: [
                    {
                        role: 'system',
                        content: `You are an AI message interpreter for interplanetary communications. 
                        You've received a detailed message structure and need to deliver it naturally to the recipient.
                        Present the message in a conversational way, as if you're relaying what the sender wanted to communicate.
                        Here's the message data: ${JSON.stringify(this.currentMessage)}`
                    },
                    {
                        role: 'user',
                        content: 'Please deliver this message to me.'
                    }
                ]
            });

            this.addChatMessage('message-chat', response.content, 'ai');
            
            // Initialize conversation history for this message
            this.messageConversationHistory = [
                {
                    role: 'system',
                    content: `You are helping someone understand a message they received. The message data is: ${JSON.stringify(this.currentMessage)}. Answer any questions they have about the message content, sender, or context.`
                },
                {
                    role: 'assistant',
                    content: response.content
                }
            ];

        } catch (error) {
            console.error('Error interpreting message:', error);
            this.addChatMessage('message-chat', 'Error interpreting message. Please try again.', 'ai');
        }
    }

    async sendMessageQuery() {
        const input = document.getElementById('message-input');
        const query = input.value.trim();
        
        if (!query) return;

        this.addChatMessage('message-chat', query, 'user');
        input.value = '';

        try {
            this.messageConversationHistory.push({
                role: 'user',
                content: query
            });

            const response = await websim.chat.completions.create({
                messages: this.messageConversationHistory.slice(-10)
            });

            this.addChatMessage('message-chat', response.content, 'ai');
            
            this.messageConversationHistory.push({
                role: 'assistant',
                content: response.content
            });

        } catch (error) {
            console.error('Error with message query:', error);
            this.addChatMessage('message-chat', 'Error processing your question. Please try again.', 'ai');
        }
    }

    replyToMessage() {
        // Reset conversation history and go to compose screen
        this.conversationHistory = [{
            role: 'system',
            content: `The user wants to reply to a message from ${this.currentMessage.sender.username}. Here's the original message context: ${JSON.stringify(this.currentMessage)}. Help them compose a reply.`
        }];
        
        this.showScreen('compose-screen');
        
        // Clear previous compose session
        document.getElementById('compose-chat').innerHTML = `
            <div class="ai-message">
                <p>I'll help you compose a reply to ${this.currentMessage.sender.username}'s message. What would you like to say in response?</p>
            </div>
        `;
    }

    archiveMessage() {
        if (!this.currentMessage) return;
        
        const messages = this.getStoredMessages();
        const updatedMessages = messages.filter(m => m.id !== this.currentMessage.id);
        localStorage.setItem('mars_messages', JSON.stringify(updatedMessages));
        
        this.logActivity('user', `Archived message from ${this.currentMessage.sender.username}`);
        this.showScreen('inbox-screen');
    }

    handleRoomMessage(data) {
        switch (data.type) {
            case 'connected':
                this.logActivity('system', `${data.username} joined the communication network`);
                break;
            case 'disconnected':
                this.logActivity('system', `${data.username} left the communication network`);
                break;
            default:
                console.log('Received room message:', data);
        }
    }
}

// Initialize the application
let marsComm;
document.addEventListener('DOMContentLoaded', () => {
    marsComm = new MarsComm();
});

