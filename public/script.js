// Secret Santa Frontend JavaScript
const API_BASE = '';

// DOM Elements
const registerSection = document.getElementById('register-section');
const loginSection = document.getElementById('login-section');
const revealSection = document.getElementById('reveal-section');
const adminSection = document.getElementById('admin-section');

// Status bar
const statusBar = document.getElementById('status-bar');
const participantStatus = document.getElementById('participant-status');

// Register elements
const registerName = document.getElementById('register-name');
const registerPassword = document.getElementById('register-password');
const registerBtn = document.getElementById('register-btn');
const registerMessage = document.getElementById('register-message');
const goToLoginBtn = document.getElementById('go-to-login-btn');
const adminPanelBtn = document.getElementById('admin-panel-btn');

// Login elements
const loginName = document.getElementById('login-name');
const loginPassword = document.getElementById('login-password');
const loginBtn = document.getElementById('login-btn');
const loginError = document.getElementById('login-error');
const backToRegisterBtn = document.getElementById('back-to-register-btn');

// Reveal elements
const giverName = document.getElementById('giver-name');
const receiverName = document.getElementById('receiver-name');
const logoutBtn = document.getElementById('logout-btn');

// Admin elements
const adminPassword = document.getElementById('admin-password');
const adminParticipantCount = document.getElementById('admin-participant-count');
const adminGameStatus = document.getElementById('admin-game-status');
const participantsList = document.getElementById('participants-list');
const participantsDisplay = document.getElementById('participants-display');
const shuffleBtn = document.getElementById('shuffle-btn');
const resetBtn = document.getElementById('reset-btn');
const adminMessage = document.getElementById('admin-message');
const backFromAdminBtn = document.getElementById('back-from-admin-btn');

// Helper Functions
function showSection(section) {
    registerSection.classList.add('hidden');
    loginSection.classList.add('hidden');
    revealSection.classList.add('hidden');
    adminSection.classList.add('hidden');
    section.classList.remove('hidden');
}

function showMessage(element, message, type = 'error') {
    element.textContent = message;
    element.className = `message ${type}`;
    element.classList.remove('hidden');
}

function hideMessage(element) {
    element.classList.add('hidden');
}

// Update status bar
async function updateStatus() {
    try {
        const response = await fetch(`${API_BASE}/api/status`);
        const data = await response.json();

        if (data.isShuffled) {
            participantStatus.textContent = `🎉 Game Started! ${data.participantCount} participants - Login to see your match!`;
            statusBar.style.background = 'rgba(0, 255, 0, 0.2)';
        } else {
            participantStatus.textContent = `📝 ${data.participantCount} participants registered - Waiting for game to start`;
            statusBar.style.background = 'rgba(255, 215, 0, 0.2)';
        }

        return data;
    } catch (error) {
        console.error('Error updating status:', error);
        participantStatus.textContent = '❌ Unable to connect to server';
        statusBar.style.background = 'rgba(255, 0, 0, 0.2)';
        return null;
    }
}

// Register new participant
async function register() {
    const name = registerName.value.trim();
    const password = registerPassword.value;

    if (!name) {
        showMessage(registerMessage, 'Please enter your name', 'error');
        return;
    }

    if (!password || password.length < 4) {
        showMessage(registerMessage, 'Password must be at least 4 characters', 'error');
        return;
    }

    registerBtn.disabled = true;
    registerBtn.textContent = '⏳ Registering...';
    hideMessage(registerMessage);

    try {
        const response = await fetch(`${API_BASE}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Registration failed');
        }

        showMessage(registerMessage, data.message, 'success');
        registerName.value = '';
        registerPassword.value = '';
        updateStatus();

    } catch (error) {
        showMessage(registerMessage, error.message, 'error');
    } finally {
        registerBtn.disabled = false;
        registerBtn.textContent = '🎁 Register';
    }
}

// Login and reveal assignment
async function login() {
    const name = loginName.value.trim();
    const password = loginPassword.value;

    if (!name) {
        showMessage(loginError, 'Please enter your name', 'error');
        return;
    }

    if (!password) {
        showMessage(loginError, 'Please enter your password', 'error');
        return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = '🔍 Looking up...';
    hideMessage(loginError);

    try {
        const response = await fetch(`${API_BASE}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Login failed');
        }

        // Show reveal section
        giverName.textContent = data.giver;
        receiverName.textContent = data.receiver;
        showSection(revealSection);

    } catch (error) {
        showMessage(loginError, error.message, 'error');
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = '🎁 Reveal My Match';
    }
}

// Load admin panel data
async function loadAdminData() {
    try {
        const [statusRes, participantsRes] = await Promise.all([
            fetch(`${API_BASE}/api/status`),
            fetch(`${API_BASE}/api/participants`)
        ]);

        const statusData = await statusRes.json();
        const participantsData = await participantsRes.json();

        adminParticipantCount.textContent = statusData.participantCount;
        adminGameStatus.textContent = statusData.isShuffled ? '🎉 Started' : '⏳ Not Started';

        if (participantsData.participants && participantsData.participants.length > 0) {
            participantsDisplay.innerHTML = participantsData.participants
                .map(name => `<li>${name}</li>`)
                .join('');
            participantsList.classList.remove('hidden');
        } else {
            participantsList.classList.add('hidden');
        }

        // Disable shuffle if already started
        shuffleBtn.disabled = statusData.isShuffled;
        if (statusData.isShuffled) {
            shuffleBtn.textContent = '✅ Already Shuffled';
        }

    } catch (error) {
        console.error('Error loading admin data:', error);
    }
}

// Shuffle assignments (Admin)
async function shuffleAssignments() {
    const password = adminPassword.value;

    if (!password) {
        showMessage(adminMessage, 'Please enter admin password', 'error');
        return;
    }

    if (!confirm('Are you sure you want to generate assignments? This will close registration.')) {
        return;
    }

    shuffleBtn.disabled = true;
    shuffleBtn.textContent = '🎲 Shuffling...';
    hideMessage(adminMessage);

    try {
        const response = await fetch(`${API_BASE}/api/shuffle`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ adminPassword: password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to shuffle');
        }

        showMessage(adminMessage, data.message, 'success');
        shuffleBtn.textContent = '✅ Already Shuffled';
        updateStatus();
        loadAdminData();

    } catch (error) {
        showMessage(adminMessage, error.message, 'error');
        shuffleBtn.disabled = false;
        shuffleBtn.textContent = '🎲 Shuffle & Generate Assignments';
    }
}

// Reset game (Admin)
async function resetGame() {
    const password = adminPassword.value;

    if (!password) {
        showMessage(adminMessage, 'Please enter admin password', 'error');
        return;
    }

    if (!confirm('⚠️ WARNING: This will delete ALL participants and assignments. Are you sure?')) {
        return;
    }

    if (!confirm('This action cannot be undone. Type "yes" to confirm...')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/reset`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ adminPassword: password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to reset');
        }

        showMessage(adminMessage, 'Game reset successfully!', 'success');
        shuffleBtn.disabled = false;
        shuffleBtn.textContent = '🎲 Shuffle & Generate Assignments';
        updateStatus();
        loadAdminData();

    } catch (error) {
        showMessage(adminMessage, error.message, 'error');
    }
}

// Event Listeners
registerBtn.addEventListener('click', register);
registerName.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') registerPassword.focus();
});
registerPassword.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') register();
});

goToLoginBtn.addEventListener('click', () => {
    hideMessage(registerMessage);
    showSection(loginSection);
});

adminPanelBtn.addEventListener('click', () => {
    hideMessage(registerMessage);
    loadAdminData();
    showSection(adminSection);
});

loginBtn.addEventListener('click', login);
loginName.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') loginPassword.focus();
});
loginPassword.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') login();
});

backToRegisterBtn.addEventListener('click', () => {
    hideMessage(loginError);
    loginName.value = '';
    loginPassword.value = '';
    showSection(registerSection);
});

logoutBtn.addEventListener('click', () => {
    loginName.value = '';
    loginPassword.value = '';
    showSection(loginSection);
});

shuffleBtn.addEventListener('click', shuffleAssignments);
resetBtn.addEventListener('click', resetGame);

backFromAdminBtn.addEventListener('click', () => {
    hideMessage(adminMessage);
    adminPassword.value = '';
    showSection(registerSection);
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    updateStatus();
    showSection(registerSection);
});
