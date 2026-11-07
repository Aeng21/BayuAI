// State Management
let systemState = 'OFFLINE'; // OFFLINE, IDLE, ACTIVE, PROCESSING, SPEAKING
let apiKey = localStorage.getItem('bayu_api_key') || '';
let recognition;
let synth = window.speechSynthesis;
let voices = [];
let selectedVoice = null;
let activeCommandBuffer = ''; // Buffer untuk mencatat pertanyaan panjang
let isLongMode = false; // Penanda Mode Cerita Panjang

// DOM Elements
const orb = document.getElementById('orb');
const stateLabel = document.getElementById('state-label');
const connectionDot = document.getElementById('connection-dot');
const systemText = document.getElementById('system-text');
const userTranscript = document.getElementById('user-transcript');
const aiResponse = document.getElementById('ai-response');
const settingsPanel = document.getElementById('settings-panel');
const apiKeyInput = document.getElementById('api-key-input');
const saveKeyBtn = document.getElementById('save-key-btn');
const clockDisplay = document.getElementById('clock');
const resetKeyBtn = document.getElementById('reset-key-btn');
const memoryBtn = document.getElementById('memory-btn');
const memoryPanel = document.getElementById('memory-panel');
const closeMemoryBtn = document.getElementById('close-memory-btn');
const memoryContent = document.getElementById('memory-content');
const historyPanel = document.getElementById('history-panel');
const historyContent = document.getElementById('history-content');
const secretTrigger = document.getElementById('secret-trigger');
const secretMenu = document.getElementById('secret-menu');

// History & Memory State
let chatHistory = [];
let agentMemories = JSON.parse(localStorage.getItem('bayu_memories')) || [];
let groqModel = null; // Dynamically fetched model

// Clock
setInterval(() => {
    const now = new Date();
    clockDisplay.innerText = now.toLocaleTimeString('id-ID');
}, 1000);

// Initialize System
if (!apiKey) {
    settingsPanel.classList.remove('hidden');
} else {
    settingsPanel.classList.add('hidden');
    initSpeechRecognition();
}

// Secret Trigger Toggle
secretTrigger.addEventListener('click', () => {
    secretMenu.classList.toggle('hidden');
});


function addHistory(role, text) {
    chatHistory.push({ role, text });
    renderHistory();
}

function renderHistory() {
    historyContent.innerHTML = '';
    chatHistory.forEach(item => {
        const div = document.createElement('div');
        div.className = `history-item ${item.role}`;
        div.innerHTML = `<strong>${item.role === 'user' ? 'YOU' : 'BAYU'}:</strong> ${item.text}`;
        historyContent.appendChild(div);
    });
    // Auto scroll to bottom
    historyContent.scrollTop = historyContent.scrollHeight;
}

// Memory Toggle & Render
memoryBtn.addEventListener('click', () => {
    memoryPanel.classList.toggle('open');
    renderMemories();
});

closeMemoryBtn.addEventListener('click', () => {
    memoryPanel.classList.remove('open');
});

function renderMemories() {
    memoryContent.innerHTML = '';
    if (agentMemories.length === 0) {
        memoryContent.innerHTML = '<p style="color: #666; font-size: 14px; text-align: center;">Tidak ada data memori.</p>';
    }
    agentMemories.forEach((mem, index) => {
        const div = document.createElement('div');
        div.className = 'memory-item';
        div.innerHTML = `
            <span>${mem}</span>
            <button class="delete-mem-btn" data-index="${index}" title="Hapus Data">&#128465;</button>
        `;
        memoryContent.appendChild(div);
    });

    // Attach delete events
    document.querySelectorAll('.delete-mem-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = e.target.getAttribute('data-index');
            agentMemories.splice(idx, 1);
            localStorage.setItem('bayu_memories', JSON.stringify(agentMemories));
            renderMemories();
        });
    });
}

saveKeyBtn.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    if (key) {
        localStorage.setItem('bayu_api_key', key);
        apiKey = key;
        settingsPanel.classList.add('hidden');
        initSpeechRecognition();
    } else {
        alert('API Key tidak boleh kosong!');
    }
});

// Reset API Key Logic
resetKeyBtn.addEventListener('click', () => {
    if (confirm("Reset API Key? (Anda harus memasukkan API Key baru)")) {
        localStorage.removeItem('bayu_api_key');
        apiKey = '';
        settingsPanel.classList.remove('hidden');
        try { recognition.stop(); } catch (e) { }
        updateUI('OFFLINE');
    }
});

function updateUI(state) {
    systemState = state;
    orb.className = 'orb ' + state.toLowerCase();

    switch (state) {
        case 'IDLE':
            stateLabel.innerText = 'AWAITING COMMAND';
            connectionDot.className = 'dot';
            systemText.innerText = 'SYSTEM ONLINE';
            break;
        case 'ACTIVE':
            stateLabel.innerText = 'LISTENING...';
            connectionDot.className = 'dot listening';
            systemText.innerText = 'AUDIO INPUT ACTIVE';
            break;
        case 'PROCESSING':
            stateLabel.innerText = 'PROCESSING...';
            connectionDot.className = 'dot processing';
            systemText.innerText = 'UPLINK ACTIVE';
            break;
        case 'SPEAKING':
            stateLabel.innerText = 'TRANSMITTING...';
            connectionDot.className = 'dot listening';
            systemText.innerText = 'AUDIO OUTPUT ACTIVE';
            break;
        case 'OFFLINE':
            stateLabel.innerText = 'SYSTEM OFFLINE';
            connectionDot.className = 'dot offline';
            systemText.innerText = 'SYSTEM OFFLINE';
            break;
    }
    
    // Update OS-level Indicator
    fetch('/api/state?status=' + state).catch(e => console.log('OS Indicator offline'));
}

// Speech Recognition Setup
function initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert("Browser Anda tidak mendukung Web Speech API. Gunakan Google Chrome.");
        return;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1; // Memaksa fokus akurasi pada satu tebakan terbaik
    recognition.lang = 'id-ID';

    recognition.onstart = () => {
        updateUI('IDLE');
    };

    let finalTranscript = '';

    recognition.onresult = (event) => {
        if (systemState === 'PROCESSING') return;

        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
            let t = event.results[i][0].transcript.toLowerCase();

            // Fitur Hentikan Suara dengan kata "cukup"
            if (systemState === 'SPEAKING' && t.includes('cukup')) {
                window.stopSpeaking = true;
                synth.cancel(); // Langsung potong suara
                updateUI('IDLE');
                return;
            }

            if (systemState === 'SPEAKING') {
                continue; // Abaikan sisa omongan saat sedang bicara agar tidak merekam suaranya sendiri
            }

            if (event.results[i].isFinal) {
                finalTranscript = t;
                processTranscript(finalTranscript);
                finalTranscript = ''; // reset after processing
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }

        if (systemState === 'SPEAKING') return; // Jangan update UI saat speaking

        if (interimTranscript) {
            // Tampilkan apa yang sedang diucapkan ditambah dengan kalimat yang sudah terkumpul
            if (systemState === 'ACTIVE') {
                userTranscript.innerText = activeCommandBuffer + interimTranscript;
            } else {
                userTranscript.innerText = interimTranscript;
            }
            
            // Detect wake word in interim to provide faster visual feedback
            if (systemState === 'IDLE' && interimTranscript.toLowerCase().includes('bayu')) {
                updateUI('ACTIVE');
                activeCommandBuffer = ''; // reset buffer
            }
        }
    };

    recognition.onerror = (event) => {
        console.error("Speech Recognition Error: ", event.error);
        if (event.error === 'not-allowed') {
            alert('Akses mikrofon ditolak.');
            updateUI('OFFLINE');
        }
    };

    recognition.onend = () => {
        // Auto restart if not manually stopped
        if (apiKey) {
            try { recognition.start(); } catch (e) { }
        }
    };

    try {
        recognition.start();
    } catch (e) {
        console.log("Already started");
    }
}

function processTranscript(text) {
    if (systemState === 'IDLE') {
        if (text.includes('bayu')) {
            updateUI('ACTIVE');
            activeCommandBuffer = ''; // Reset buffer
            isLongMode = false; // Default mode singkat
            
            // Check if there is command after "bayu"
            const parts = text.split('bayu');
            let command = parts[1] ? parts[1].trim() : '';
            
            if (command.includes('begini')) {
                // Masuk ke Mode Cerita (Panjang)
                isLongMode = true;
                let cleanCommand = command.replace(/begini/g, '').trim();
                activeCommandBuffer += cleanCommand + (cleanCommand ? ' ' : '');
                userTranscript.innerText = activeCommandBuffer + "... (Mode Cerita: bilang 'jawab bayu' untuk selesai)";
            } else if (command.length > 0) {
                // Mode Singkat: Langsung Eksekusi
                executeCommand(command);
            } else {
                // Menunggu instruksi selanjutnya
                aiResponse.innerText = "Iya pak?";
                speakText("Iya pak?", false);
            }
        }
    } else if (systemState === 'ACTIVE') {
        if (!isLongMode) {
            // Cek apakah pengguna beralih ke Mode Cerita (termasuk jika mereka mengulang kata 'bayu begini')
            const lowerText = text.trim().toLowerCase();
            if (lowerText.includes('begini')) {
                isLongMode = true;
                // Buang kata 'bayu' dan 'begini' agar buffer bersih
                let cleanText = lowerText.replace(/bayu/g, '').replace(/begini/g, '').trim();
                activeCommandBuffer += cleanText + ' ';
                userTranscript.innerText = activeCommandBuffer + "... (Mode Cerita: bilang 'jawab bayu' untuk selesai)";
            } else {
                // Mode Singkat: Langsung Eksekusi
                executeCommand(text);
            }
        } else {
            // Sedang berada di Mode Cerita Panjang
            activeCommandBuffer += text + ' ';
            
            if (activeCommandBuffer.includes('jawab bayu')) {
                // Hapus kata kunci dari perintah akhir
                const finalCommand = activeCommandBuffer.replace('jawab bayu', '').trim();
                userTranscript.innerText = finalCommand;
                activeCommandBuffer = ''; // Reset buffer
                isLongMode = false; // Reset mode
                executeCommand(finalCommand);
            } else {
                // Terus kumpulkan kata-kata pengguna
                userTranscript.innerText = activeCommandBuffer + "... (Mode Cerita: bilang 'jawab bayu' untuk selesai)";
            }
        }
    }
}

async function executeCommand(command) {
    if (!command || command.trim() === '') return;

    updateUI('PROCESSING');

    // 100% BULLETPROOF NATIVE MEMORY EXTRACTION
    // Membaca kata kunci secara langsung tanpa mengandalkan AI
    const lowerCommand = command.toLowerCase();
    const explicitMemMatch = command.match(/(?:simpan di memori|simpan dimemori|mulai sekarang ingat bahwa|mulai sekarang ingat|mulai sekarang)\s+(.*)/i);
    if (explicitMemMatch) {
        let memoryToSave = explicitMemMatch[1].trim();
        if (memoryToSave) {
            // Kapitalisasi huruf pertama
            memoryToSave = memoryToSave.charAt(0).toUpperCase() + memoryToSave.slice(1);
            agentMemories.push(memoryToSave);
            localStorage.setItem('bayu_memories', JSON.stringify(agentMemories));
            renderMemories(); // Refresh UI memori
        }
    }

    // FITUR YOUTUBE AMAN (OS-LEVEL WINDOW CONTROL)
    // Perbaikan: Kata 'buka' hanya berlaku jika diikuti kata 'lagu/video' agar tidak bertabrakan dengan perintah buka website
    const ytMatch = command.match(/(?:putar|nyalakan|mainkan|setel)\s+(?:lagu|video|musik\s+)?(.*)/i) || 
                    command.match(/buka\s+(?:lagu|video|musik)\s+(.*)/i);
                    
    if (ytMatch && !lowerCommand.includes('simpan')) {
        let query = ytMatch[1] || ytMatch[2]; // Tergantung regex mana yang tembus
        if (query) {
            query = query.replace(/di youtube$/gi, '').trim(); 
            const reply = `Baik pak, memutar ${query} di YouTube.`;
            aiResponse.innerText = reply;
            addHistory('user', command);
            addHistory('bayu', reply);
            speakText(reply, true);
            
            const safeQuery = encodeURIComponent(query);
            fetch('/api/search?q=' + safeQuery)
                .then(res => res.json())
                .then(data => {
                    if (data.error) {
                        aiResponse.innerText = "Maaf pak, lagu tidak ditemukan.";
                        speakText("Maaf pak, lagu tidak ditemukan.", true);
                    }
                })
                .catch(err => console.error(err));
            return;
        }
    }

    // FITUR PENCARIAN GOOGLE (WEB & GAMBAR)
    // Kata-kata imbuhan (aku, saya, tolong, dong) diabaikan agar tidak masuk ke pencarian
    let imgMatch = command.match(/(?:cari|carikan|tampilkan)(?:\s+(?:aku|saya|untukku|dong|tolong|coba))?\s+(?:gambar|foto|fotonya|gambarnya)\s+(.+)/i) || 
                   command.match(/(?:cari|carikan)(?:\s+(?:aku|saya|untukku|dong|tolong|coba))?\s+(.+)\s+(?:gambar|foto|fotonya|gambarnya)/i);
                   
    let switchImgMatch = command.match(/(?:cari|carikan|tampilkan|lihat|mana)(?:\s+(?:aku|saya|untukku|dong|tolong|coba))?\s+(?:gambar|foto|gambarnya|fotonya)$/i);
    let searchMatch = command.match(/(?:cari|carikan|searching)(?:\s+(?:aku|saya|untukku|dong|tolong|coba))?\s+(.+)/i);
    
    window.lastSearchQuery = window.lastSearchQuery || ""; // Simpan memori pencarian sementara
    
    if (imgMatch) {
        let query = (imgMatch[1] || imgMatch[2]).trim();
        window.lastSearchQuery = query;
        
        const reply = `Baik pak, menampilkan gambar ${query}.`;
        aiResponse.innerText = reply;
        addHistory('user', command);
        addHistory('bayu', reply);
        speakText(reply, true);
        
        const googleUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`;
        fetch('/api/open?url=' + encodeURIComponent(googleUrl));
        return;
    } 
    else if (switchImgMatch && window.lastSearchQuery) {
        const reply = `Baik pak, beralih ke pencarian gambar untuk ${window.lastSearchQuery}.`;
        aiResponse.innerText = reply;
        addHistory('user', command);
        addHistory('bayu', reply);
        speakText(reply, true);
        
        const googleUrl = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(window.lastSearchQuery)}`;
        fetch('/api/open?url=' + encodeURIComponent(googleUrl));
        return;
    }
    else if (searchMatch) {
        let query = searchMatch[1].trim();
        window.lastSearchQuery = query;
        
        const reply = `Baik pak, mencari informasi tentang ${query}.`;
        aiResponse.innerText = reply;
        addHistory('user', command);
        addHistory('bayu', reply);
        speakText(reply, true);
        
        const googleUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
        fetch('/api/open?url=' + encodeURIComponent(googleUrl));
        return;
    }

    // FITUR MEMBUKA SITUS / APLIKASI WEB UMUM
    const bukaMatch = command.match(/^buka\s+(.*)/i);
    if (bukaMatch && !lowerCommand.includes('simpan')) {
        let query = bukaMatch[1].trim();
        const reply = `Baik pak, membuka ${query}.`;
        aiResponse.innerText = reply;
        addHistory('user', command);
        addHistory('bayu', reply);
        speakText(reply, true);
        
        const luckyUrl = `https://www.google.com/search?btnI=1&q=${encodeURIComponent(query)}`;
        fetch('/api/open?url=' + encodeURIComponent(luckyUrl));
        return;
    }

    // FITUR MENUTUP PENCARIAN ATAU LAGU
    const stopMatch = command.match(/(?:matikan|hentikan|tutup|berhenti|stop)\s+(?:lagu|video|musik|pencarian|google|tab|gambar)/i) || command.match(/^(?:matikan|hentikan|tutup|berhenti|stop)$/i);
    if (stopMatch && !lowerCommand.includes('simpan')) {
        const reply = "Baik pak, saya tutup.";
        aiResponse.innerText = reply;
        addHistory('user', command);
        addHistory('bayu', reply);
        speakText(reply, true);
        
        fetch('/api/stop')
            .then(res => res.json())
            .then(data => console.log("Layar dimatikan oleh sistem OS"))
            .catch(err => console.error("Gagal mematikan layar:", err));
            
        return; // Berhenti di sini
    }

    // Inject Memories into System Prompt (Memory yang baru saja disimpan otomatis langsung masuk ke sini)
    let memoryContext = agentMemories.length > 0
        ? "\n\nDATABASE MEMORI TENTANG PENGGUNA (INGAT INI):\n- " + agentMemories.join("\n- ")
        : "";

    const systemPrompt = `Anda adalah asisten AI bernama BAYU, asisten pribadi virtual terinspirasi dari J.A.R.V.I.S.
Aturan ketat:
1. SESUAIKAN panjang jawaban dengan pertanyaan. Jika pengguna bertanya/bicara pendek, jawablah dengan sangat singkat. Jika pengguna bercerita/bertanya panjang lebar, jawablah dengan detail, panjang, dan komprehensif (sebagai teman curhat), namun tetap relevan dan tidak bertele-tele.
2. Gunakan bahasa Indonesia yang natural seperti manusia berbicara.
3. Selalu panggil pengguna dengan sebutan "Pak" kecuali mereka meminta panggilan lain di dalam memori.
4. JANGAN gunakan format markdown seperti **bold**, *italic*, atau list, karena teks ini dibaca oleh mesin suara.
5. FITUR MEMORI: Jika pengguna menyuruh Anda mengingat sesuatu ATAU menggunakan kata kunci "simpan di memori", "simpan dimemori", atau "mulai sekarang" (misal: "mulai sekarang panggil saya Budi"), Anda WAJIB membalas dengan natural lalu selipkan tag XML ini di ujung kalimat Anda: <MEMORY>informasi yang diingat</MEMORY>. 
Contoh yang benar: Baik Pak, mulai sekarang saya akan memanggil Anda Budi. <MEMORY>Nama pengguna adalah Budi</MEMORY>
HANYA gunakan tag <MEMORY> jika ada perintah untuk mengingat atau ada informasi BARU yang perlu diingat.${memoryContext}`;

    try {
        addHistory('user', command);

        // Ambil model aktif dari Groq secara pintar agar tidak terkena model berbayar/gated
        if (!groqModel) {
            const modelRes = await fetch('https://api.groq.com/openai/v1/models', {
                headers: { 'Authorization': `Bearer ${apiKey}` }
            });
            const modelData = await modelRes.json();

            let targetModel = null;
            const safeKeywords = ['gpt-oss-20b', 'llama', 'qwen', 'mixtral', 'gemma'];

            for (let keyword of safeKeywords) {
                const found = modelData.data.find(m => m.id.toLowerCase().includes(keyword));
                if (found) {
                    targetModel = found.id;
                    break;
                }
            }

            // Jika tidak ketemu, cari yang tidak ada karakter '/' (biasanya model aneh/gated pakai /)
            if (!targetModel) {
                const fallback = modelData.data.find(m => !m.id.includes('/'));
                targetModel = fallback ? fallback.id : modelData.data[0].id;
            }

            groqModel = targetModel;
        }

        // Build short-term memory (conversation history)
        // Ambil maksimal 8 pesan terakhir agar tidak terlalu panjang
        const recentHistory = chatHistory.slice(-8).map(item => ({
            role: item.role === 'user' ? 'user' : 'assistant',
            content: item.text
        }));

        const messagesPayload = [
            { role: 'system', content: systemPrompt },
            ...recentHistory
        ];

        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: groqModel,
                messages: messagesPayload,
                max_tokens: 1024 // Memberi keleluasaan AI untuk merespons panjang jika diperlukan
            })
        });

        const data = await response.json();

        if (data.error) {
            throw new Error(data.error.message);
        }

        let aiText = data.choices[0].message.content;

        // Cek apakah AI menyimpan memori baru (menggunakan XML tag <MEMORY>)
        const memoryMatch = aiText.match(/<MEMORY>(.*?)<\/MEMORY>/is);
        if (memoryMatch) {
            const newMemory = memoryMatch[1].trim();
            agentMemories.push(newMemory);
            localStorage.setItem('bayu_memories', JSON.stringify(agentMemories));
            if (memoryPanel.classList.contains('open')) renderMemories();

            // Hapus tag memori dari teks yang akan diucapkan
            aiText = aiText.replace(/<MEMORY>(.*?)<\/MEMORY>/is, '');
        }

        aiText = aiText.replace(/[*#]/g, '').trim(); // bersihkan sisa markdown jika ada

        // Fallback jika AI hanya mengirim kode memori tanpa teks obrolan
        if (aiText === '') {
            aiText = "Baik Pak, saya sudah menyimpan informasi tersebut ke dalam database memori.";
        }

        aiResponse.innerText = aiText;
        addHistory('bayu', aiText);
        speakText(aiText, true);

    } catch (error) {
        console.error(error);
        const errorMsg = "Error: " + error.message;
        aiResponse.innerText = errorMsg;
        speakText("Maaf pak, terjadi kesalahan pada sistem pusat.", true);
    }
}

function speakText(text, returnToIdle = true) {
    updateUI('SPEAKING');

    // JANGAN stop recognition di sini karena kita butuh mendengar perintah "cukup"
    // try { recognition.stop(); } catch (e) { }

    window.stopSpeaking = false; // Reset flag stop

    // Memecah teks panjang menjadi kalimat-kalimat pendek
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
    let currentSentenceIndex = 0;

    function speakNextSentence() {
        if (window.stopSpeaking) return; // Jika user bilang cukup, hentikan loop kalimat

        if (currentSentenceIndex >= sentences.length) {
            // Selesai bicara semua kalimat
            if (returnToIdle) {
                updateUI('IDLE');
            } else {
                updateUI('ACTIVE');
            }
            userTranscript.innerText = '...';
            aiResponse.innerText = '';
            // Tidak perlu restart karena tidak pernah distop
            return;
        }

        const sentence = sentences[currentSentenceIndex].trim();
        if (!sentence) {
            currentSentenceIndex++;
            speakNextSentence();
            return;
        }

        const utterance = new SpeechSynthesisUtterance(sentence);
        utterance.lang = 'id-ID';
        utterance.rate = 1.0; 
        utterance.pitch = 0.2; 
        
        if (selectedVoice) {
            utterance.voice = selectedVoice;
        }

        utterance.onend = () => {
            currentSentenceIndex++;
            speakNextSentence();
        };

        utterance.onerror = (e) => {
            console.error("Speech Synthesis Error", e);
            currentSentenceIndex++;
            speakNextSentence(); // Lanjut ke kalimat berikutnya meski error
        };

        synth.speak(utterance);
    }

    speakNextSentence();
}

// Load voices to ensure they are ready
function initVoices() {
    voices = synth.getVoices();
    // Cari suara cowok Indonesia (Andika untuk Windows, Ardi untuk Edge)
    selectedVoice = voices.find(v => v.lang.includes('id') && (v.name.toLowerCase().includes('andika') || v.name.toLowerCase().includes('ardi') || v.name.toLowerCase().includes('male')))
        || voices.find(v => v.lang.includes('id'))
        || voices[0];
}

synth.onvoiceschanged = initVoices;
initVoices(); // Panggil sekali untuk jaga-jaga jika sudah terload
