document.addEventListener("DOMContentLoaded", () => {
    // API Endpoint Base URL (empty for same host)
    const API_BASE = "";

    // DOM Elements - Navigation & Core UI
    const navItems = document.querySelectorAll(".nav-item");
    const tabContents = document.querySelectorAll(".tab-content");
    const tabTitle = document.getElementById("current-tab-title");
    const tabDesc = document.getElementById("current-tab-desc");
    const loadingOverlay = document.getElementById("loading-overlay");
    const loadingText = document.getElementById("loading-text");
    const langSelect = document.getElementById("lang-select");

    // DOM Elements - Chat Tab
    const chatForm = document.getElementById("chat-form");
    const chatInput = document.getElementById("chat-input");
    const chatMessages = document.getElementById("chat-messages");
    const newChatBtn = document.getElementById("new-chat-btn");
    const chatHistoryList = document.getElementById("chat-history-list");
    const chatAttachBtn = document.getElementById("chat-attach-btn");
    const chatFileInput = document.getElementById("chat-file-input");
    const chatMicBtn = document.getElementById("chat-mic-btn");
    const micStatus = document.getElementById("mic-status");

    // DOM Elements - Document Notice Tab (Deep Analysis)
    const dropZone = document.getElementById("drop-zone");
    const fileInput = document.getElementById("file-input");
    const docPasteInput = document.getElementById("doc-paste-input");
    const analyzeBtn = document.getElementById("analyze-btn");
    const analysisResults = document.getElementById("analysis-results");
    const analysisContent = document.getElementById("analysis-content");
    const analyzedFilename = document.getElementById("analyzed-filename");
    const resetDocBtn = document.getElementById("reset-doc-btn");

    // State Variables
    let sessions = [];          // Chat history sessions
    let currentSessionId = null; // Active chat session ID
    let currentSpeakingUtterance = null;
    let currentSpeakingBtn = null;

    // Initialize Speech Recognition (STT)
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let isRecording = false;

    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
            isRecording = true;
            chatMicBtn.classList.add("active");
            micStatus.style.display = "flex";
        };

        recognition.onend = () => {
            isRecording = false;
            chatMicBtn.classList.remove("active");
            micStatus.style.display = "none";
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            chatInput.value = (chatInput.value + " " + transcript).trim();
            // Trigger input auto-resize
            chatInput.dispatchEvent(new Event("input"));
        };

        recognition.onerror = (event) => {
            console.error("Speech recognition error:", event.error);
            isRecording = false;
            chatMicBtn.classList.remove("active");
            micStatus.style.display = "none";
            alert(`Voice Recognition Error: ${event.error}. Please check microphone permissions.`);
        };
    } else {
        chatMicBtn.style.display = "none"; // Hide voice icon if not supported
    }

    // Helper: Show/Hide Loading
    function showLoading(text) {
        loadingText.textContent = text || "Consulting Gemma 4 AI...";
        loadingOverlay.style.display = "flex";
    }

    function hideLoading() {
        loadingOverlay.style.display = "none";
    }

    // 1. Tab Switching Navigation
    navItems.forEach(item => {
        item.addEventListener("click", () => {
            const targetTab = item.getAttribute("data-tab");
            
            navItems.forEach(n => n.classList.remove("active"));
            item.classList.add("active");
            
            tabContents.forEach(content => {
                content.classList.remove("active");
                if (content.id === targetTab) {
                    content.classList.add("active");
                }
            });

            // Update Header Titles
            if (targetTab === "chat-tab") {
                tabTitle.textContent = "Legal Consult Assistant";
                tabDesc.textContent = "Describe your situation in plain words. Know your constitutional and civil rights under Indian Law.";
            } else if (targetTab === "doc-tab") {
                tabTitle.textContent = "Notice & Document Breakdown";
                tabDesc.textContent = "Upload or paste any legal notice or contract. Gemma will explain it clause-by-clause in plain terms.";
            } else if (targetTab === "constitution-tab") {
                tabTitle.textContent = "Indian Constitution Knowledge Hub";
                tabDesc.textContent = "Learn about the framework of Indian Law, your Fundamental Rights, and civil protections.";
            }
        });
    });

    // 2. Auto-growing Chat Textarea
    chatInput.addEventListener("input", function() {
        this.style.height = "auto";
        this.style.height = (this.scrollHeight) + "px";
    });

    // Enter Key -> Send message immediately, Shift+Enter -> Insert Newline
    chatInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            chatForm.dispatchEvent(new Event("submit"));
        }
    });

    // 3. Simple Custom Markdown Parser
    function parseMarkdown(text) {
        if (!text) return "";
        let html = text;
        
        // Clean Risk Badges
        html = html.replace(/\[Risk:\s*High\]/gi, '<span class="risk-level-badge risk-high">High Risk</span>');
        html = html.replace(/\[Risk:\s*Medium\]/gi, '<span class="risk-level-badge risk-medium">Medium Risk</span>');
        html = html.replace(/\[Risk:\s*Low\]/gi, '<span class="risk-level-badge risk-low">Low Risk</span>');
        
        // Process Headings
        html = html.replace(/^### (.*$)/gim, '<h4>$1</h4>');
        html = html.replace(/^## (.*$)/gim, '<h3>$1</h3>');
        html = html.replace(/^# (.*$)/gim, '<h2>$1</h2>');
        
        // Bold Formatting
        html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        
        // Blockquotes
        html = html.replace(/^\>\s?(.*$)/gim, '<blockquote>$1</blockquote>');
        
        // Break into paragraphs and format lists
        let blocks = html.split(/\n\s*\n/);
        let formattedHtml = '';
        
        blocks.forEach(block => {
            block = block.trim();
            if (!block) return;
            
            // Check if it is a list
            if (block.startsWith('- ') || block.startsWith('* ')) {
                let items = block.split(/\n[-*]\s+/);
                items[0] = items[0].replace(/^[-*]\s+/, '');
                formattedHtml += '<ul>' + items.map(item => `<li>${item.replace(/\n/g, '<br>')}</li>`).join('') + '</ul>';
            } else if (/^\d+\.\s+/.test(block)) {
                let items = block.split(/\n\d+\.\s+/);
                items[0] = items[0].replace(/^\d+\.\s+/, '');
                formattedHtml += '<ol>' + items.map(item => `<li>${item.replace(/\n/g, '<br>')}</li>`).join('') + '</ol>';
            } else if (block.startsWith('<h3>') || block.startsWith('<h4>') || block.startsWith('<h2>') || block.startsWith('<blockquote>')) {
                formattedHtml += block.replace(/\n/g, '<br>');
            } else {
                formattedHtml += `<p>${block.replace(/\n/g, '<br>')}</p>`;
            }
        });
        
        return formattedHtml;
    }

    // 4. Append message to Chat Window
    function appendMessage(role, text, fileData = null) {
        const messageDiv = document.createElement("div");
        messageDiv.classList.add("message");
        messageDiv.classList.add(role === "user" ? "user-message" : "system-message");

        const iconDiv = document.createElement("div");
        iconDiv.classList.add("message-icon");
        iconDiv.innerHTML = role === "user" ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-scale-balanced"></i>';

        const bubbleDiv = document.createElement("div");
        bubbleDiv.classList.add("message-bubble");

        // Render inline doc badge if file is attached
        if (fileData) {
            const docBadge = document.createElement("div");
            docBadge.classList.add("inline-doc-badge");
            docBadge.innerHTML = `
                <i class="fa-solid fa-file-shield"></i>
                <div>
                    <span>${fileData.filename}</span>
                    <small>Attached Legal Notice/Document</small>
                </div>
            `;
            bubbleDiv.appendChild(docBadge);
        }

        // Render Text Content
        if (text) {
            const textContent = document.createElement("div");
            textContent.innerHTML = parseMarkdown(text);
            bubbleDiv.appendChild(textContent);
        }

        // Add Audio Reader controls for AI answers
        if (role === "model" && text) {
            const controlsDiv = document.createElement("div");
            controlsDiv.classList.add("bubble-controls");
            
            const speakBtn = document.createElement("button");
            speakBtn.classList.add("audio-play-btn");
            speakBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Read Aloud';
            
            speakBtn.addEventListener("click", () => {
                toggleSpeech(text, speakBtn);
            });
            
            controlsDiv.appendChild(speakBtn);
            bubbleDiv.appendChild(controlsDiv);
        }

        messageDiv.appendChild(iconDiv);
        messageDiv.appendChild(bubbleDiv);
        chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // 5. Voice Assistant: Text-to-Speech (Read Aloud)
    function toggleSpeech(text, btn) {
        // If already speaking the same text, stop it
        if (currentSpeakingUtterance && currentSpeakingBtn === btn) {
            window.speechSynthesis.cancel();
            resetSpeechState();
            return;
        }

        // Stop any current reading
        window.speechSynthesis.cancel();
        if (currentSpeakingBtn) {
            currentSpeakingBtn.classList.remove("speaking");
            currentSpeakingBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Read Aloud';
        }

        currentSpeakingBtn = btn;
        btn.classList.add("speaking");
        btn.innerHTML = '<i class="fa-solid fa-circle-stop"></i> Stop Reading';

        // Clean text of markdown characters for cleaner audio reading
        const cleanedText = text
            .replace(/\*\*/g, "")
            .replace(/##/g, "")
            .replace(/###/g, "")
            .replace(/-\s+/g, "")
            .replace(/\[Risk:\s*(High|Medium|Low)\]/gi, "Risk level is $1. ");

        const utterance = new SpeechSynthesisUtterance(cleanedText);
        
        // Map UI languages to TTS Locale codes
        const langCodes = {
            "English": "en-IN",
            "Hindi": "hi-IN",
            "Tamil": "ta-IN",
            "Telugu": "te-IN",
            "Bengali": "bn-IN",
            "Marathi": "mr-IN",
            "Gujarati": "gu-IN",
            "Kannada": "kn-IN",
            "Malayalam": "ml-IN",
            "detect": "en-IN"
        };

        const activeLang = langSelect.value;
        utterance.lang = langCodes[activeLang] || "en-IN";

        // Attempt to find native Indian accent voices
        const voices = window.speechSynthesis.getVoices();
        const matchedVoice = voices.find(v => v.lang.startsWith(utterance.lang.substring(0, 2)));
        if (matchedVoice) {
            utterance.voice = matchedVoice;
        }

        utterance.onend = () => {
            resetSpeechState();
        };

        utterance.onerror = () => {
            resetSpeechState();
        };

        currentSpeakingUtterance = utterance;
        window.speechSynthesis.speak(utterance);
    }

    function resetSpeechState() {
        if (currentSpeakingBtn) {
            currentSpeakingBtn.classList.remove("speaking");
            currentSpeakingBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> Read Aloud';
        }
        currentSpeakingUtterance = null;
        currentSpeakingBtn = null;
    }

    // Voice Input: Microphone click toggler
    chatMicBtn.addEventListener("click", () => {
        if (!recognition) return;
        
        if (isRecording) {
            recognition.stop();
        } else {
            // Adjust STT language to match user dropdown
            const sttLangCodes = {
                "English": "en-IN",
                "Hindi": "hi-IN",
                "Tamil": "ta-IN",
                "Telugu": "te-IN",
                "Bengali": "bn-IN",
                "Marathi": "mr-IN",
                "Gujarati": "gu-IN",
                "Kannada": "kn-IN",
                "Malayalam": "ml-IN",
                "detect": "hi-IN" // Default fallback to Hindi voice recognition
            };
            recognition.lang = sttLangCodes[langSelect.value] || "hi-IN";
            
            try {
                recognition.start();
            } catch (err) {
                console.error("Start speech failed:", err);
            }
        }
    });

    // 6. Local Storage Chat Sessions Management
    function loadSessionsFromStorage() {
        const stored = localStorage.getItem("advocate_ai_sessions");
        if (stored) {
            try {
                sessions = JSON.parse(stored);
            } catch (e) {
                sessions = [];
            }
        } else {
            sessions = [];
        }
        
        if (sessions.length === 0) {
            createNewSession();
        } else {
            currentSessionId = sessions[0].id;
            renderSessionsList();
            renderActiveChat();
        }
    }

    function saveSessionsToStorage() {
        localStorage.setItem("advocate_ai_sessions", JSON.stringify(sessions));
    }

    function createNewSession() {
        // Stop speech
        window.speechSynthesis.cancel();
        resetSpeechState();

        const newId = "session_" + Date.now();
        const newSession = {
            id: newId,
            title: "New Consultation",
            messages: [],
            language: langSelect.value
        };
        
        sessions.unshift(newSession);
        currentSessionId = newId;
        saveSessionsToStorage();
        
        renderSessionsList();
        renderActiveChat();
        
        // Show welcome message
        chatMessages.innerHTML = "";
        appendWelcomeMessage();
    }

    function deleteSession(id, e) {
        e.stopPropagation(); // Avoid triggering click select session
        
        // Stop speech if deleting active session
        if (id === currentSessionId) {
            window.speechSynthesis.cancel();
            resetSpeechState();
        }

        sessions = sessions.filter(s => s.id !== id);
        saveSessionsToStorage();
        
        if (sessions.length === 0) {
            createNewSession();
        } else {
            if (currentSessionId === id) {
                currentSessionId = sessions[0].id;
            }
            renderSessionsList();
            renderActiveChat();
        }
    }

    function selectSession(id) {
        if (currentSessionId === id) return;
        
        // Stop speech
        window.speechSynthesis.cancel();
        resetSpeechState();

        currentSessionId = id;
        
        renderSessionsList();
        renderActiveChat();
    }

    function renderSessionsList() {
        chatHistoryList.innerHTML = "";
        sessions.forEach(session => {
            const li = document.createElement("li");
            li.classList.add("history-item");
            if (session.id === currentSessionId) {
                li.classList.add("active");
            }
            li.addEventListener("click", () => selectSession(session.id));

            const contentDiv = document.createElement("div");
            contentDiv.classList.add("history-item-content");
            contentDiv.innerHTML = `
                <i class="fa-solid fa-file-lines"></i>
                <span title="${session.title}">${session.title}</span>
            `;

            const delBtn = document.createElement("button");
            delBtn.classList.add("history-delete-btn");
            delBtn.innerHTML = '<i class="fa-regular fa-trash-can"></i>';
            delBtn.addEventListener("click", (e) => deleteSession(session.id, e));

            li.appendChild(contentDiv);
            li.appendChild(delBtn);
            chatHistoryList.appendChild(li);
        });
    }

    function renderActiveChat() {
        chatMessages.innerHTML = "";
        const activeSession = sessions.find(s => s.id === currentSessionId);
        if (!activeSession) return;
        
        // Set language selector to match session
        langSelect.value = activeSession.language;

        if (activeSession.messages.length === 0) {
            appendWelcomeMessage();
        } else {
            activeSession.messages.forEach(msg => {
                appendMessage(msg.role, msg.content, msg.fileData);
            });
        }
    }

    function appendWelcomeMessage() {
        appendMessage("model", `<strong>Namaste!</strong> I am <strong>Advocate AI</strong>, your AI assistant for Indian legal and constitutional rights.
        <br><br>Describe your legal concern, or upload a document/notice in your preferred language. I will guide you through relevant legal options, authorities to approach, and next steps.`);
    }

    // 7. Send message to API /chat
    async function sendMessageToGemma(text, fileData = null) {
        const activeSession = sessions.find(s => s.id === currentSessionId);
        if (!activeSession) return;

        // If it was default welcome session, clear screen on first real message
        if (activeSession.messages.length === 0) {
            chatMessages.innerHTML = "";
        }

        // Add user message to state & screen
        const userMsg = { role: "user", content: text, fileData: fileData };
        activeSession.messages.push(userMsg);
        appendMessage("user", text, fileData);

        // Update consultation title based on the first query
        if (activeSession.title === "New Consultation" || activeSession.title === "") {
            const firstLine = fileData ? `Document: ${fileData.filename}` : text;
            activeSession.title = firstLine.length > 22 ? firstLine.substring(0, 20) + "..." : firstLine;
            renderSessionsList();
        }

        // Lock in current language
        activeSession.language = langSelect.value;
        saveSessionsToStorage();

        showLoading("Gemma 4 is analyzing your query...");

        try {
            // Build history format required by backend
            const backendHistory = activeSession.messages.map(msg => ({
                role: msg.role,
                content: msg.fileData ? `[Document Attached: ${msg.fileData.filename}]\n\n${msg.content}` : msg.content
            }));

            const response = await fetch(`${API_BASE}/api/chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    messages: backendHistory,
                    language: activeSession.language
                })
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.detail || "Server error occurred");
            }

            const data = await response.json();
            const reply = data.response;

            // Add model response to state & screen
            const modelMsg = { role: "model", content: reply };
            activeSession.messages.push(modelMsg);
            saveSessionsToStorage();
            
            appendMessage("model", reply);
        } catch (error) {
            const errorMsg = `⚠️ Error: Could not get a response. (${error.message}). Please ensure the server is running and your API key is correctly set in the .env file.`;
            appendMessage("model", errorMsg);
            
            // Save error bubble to history as well
            activeSession.messages.push({ role: "model", content: errorMsg });
            saveSessionsToStorage();
        } finally {
            hideLoading();
        }
    }

    // Chat submit event
    chatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = chatInput.value.trim();
        if (!text) return;

        chatInput.value = "";
        chatInput.style.height = "auto";
        sendMessageToGemma(text);
    });

    // Quick chips clicking
    document.addEventListener("click", (e) => {
        if (e.target.classList.contains("chip")) {
            const queryText = e.target.getAttribute("data-query");
            sendMessageToGemma(queryText);
        }
    });

    // 8. In-Chat File Attachment Handling
    chatAttachBtn.addEventListener("click", () => {
        chatFileInput.click();
    });

    chatFileInput.addEventListener("change", async (e) => {
        if (e.target.files.length === 0) return;
        const file = e.target.files[0];
        
        // Reset file input
        chatFileInput.value = "";

        // Trigger upload and analysis
        await uploadAndAnalyzeInChat(file);
    });

    async function uploadAndAnalyzeInChat(file) {
        showLoading(`Uploading and parsing ${file.name}...`);
        
        const formData = new FormData();
        formData.append("file", file);
        formData.append("language", langSelect.value);

        try {
            const response = await fetch(`${API_BASE}/api/analyze-document`, {
                method: "POST",
                body: formData
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.detail || "Document analysis failed");
            }

            const data = await response.json();

            // Document has been successfully uploaded and processed.
            // We append a custom message showing the document has been attached,
            // along with the analyzed text explanation returned by Gemma.
            const userMsgText = `Please analyze this document: ${file.name}`;
            const fileData = { filename: file.name };
            
            hideLoading();
            
            // Send the prompt along with file data to register it inside chat list
            // The API response returned from upload is injected immediately.
            const activeSession = sessions.find(s => s.id === currentSessionId);
            if (!activeSession) return;
            
            if (activeSession.messages.length === 0) {
                chatMessages.innerHTML = "";
            }

            // Append user upload event
            activeSession.messages.push({
                role: "user",
                content: userMsgText,
                fileData: fileData
            });
            appendMessage("user", userMsgText, fileData);

            // Append analysis response
            activeSession.messages.push({
                role: "model",
                content: data.analysis
            });
            appendMessage("model", data.analysis);

            // Update title
            if (activeSession.title === "New Consultation" || activeSession.title === "") {
                activeSession.title = file.name.length > 22 ? file.name.substring(0, 20) + "..." : file.name;
                renderSessionsList();
            }

            saveSessionsToStorage();

        } catch (error) {
            hideLoading();
            alert(`⚠️ Attachment Error: ${error.message}`);
        }
    }

    // 9. Document Notice Tab Handler (Deep Analysis Page)
    dropZone.addEventListener("click", () => fileInput.click());
    
    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("dragover");
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("dragover");
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragover");
        if (e.dataTransfer.files.length > 0) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener("change", (e) => {
        if (e.target.files.length > 0) {
            handleFileUpload(e.target.files[0]);
        }
    });

    async function handleFileUpload(file) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("language", langSelect.value);

        showLoading("Uploading document and running clause analysis...");

        try {
            const response = await fetch(`${API_BASE}/api/analyze-document`, {
                method: "POST",
                body: formData
            });

            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.detail || "Upload analysis failed");
            }

            const data = await response.json();
            
            // Render results
            analyzedFilename.textContent = data.filename;
            analysisContent.innerHTML = parseMarkdown(data.analysis);
            
            // Toggle view
            dropZone.parentElement.style.display = "none";
            analysisResults.style.display = "flex";
        } catch (error) {
            alert(`⚠️ Error analyzing notice: ${error.message}`);
        } finally {
            hideLoading();
        }
    }

    analyzeBtn.addEventListener("click", async () => {
        const text = docPasteInput.value.trim();
        if (!text) {
            alert("Please paste some text to analyze.");
            return;
        }

        const blob = new Blob([text], { type: "text/plain" });
        const file = new File([blob], "pasted_document.txt", { type: "text/plain" });
        
        handleFileUpload(file);
    });

    resetDocBtn.addEventListener("click", () => {
        docPasteInput.value = "";
        fileInput.value = "";
        analysisResults.style.display = "none";
        dropZone.parentElement.style.display = "block";
    });

    // 10. Constitution Hub Card clicks
    document.querySelectorAll(".hub-card").forEach(card => {
        card.addEventListener("click", () => {
            const queryText = card.getAttribute("data-query");
            
            // Switch to chat tab
            const chatTabBtn = document.querySelector('[data-tab="chat-tab"]');
            if (chatTabBtn) chatTabBtn.click();
            
            // Send query
            sendMessageToGemma(queryText);
        });
    });

    // New Chat Button
    newChatBtn.addEventListener("click", () => {
        createNewSession();
    });

    // Language dropdown selection change syncs language with active session
    langSelect.addEventListener("change", () => {
        const activeSession = sessions.find(s => s.id === currentSessionId);
        if (activeSession) {
            activeSession.language = langSelect.value;
            saveSessionsToStorage();
        }
    });

    // Start App by loading local session history
    loadSessionsFromStorage();
});
