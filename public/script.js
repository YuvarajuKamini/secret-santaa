// Secret Santa Frontend JavaScript
const API_BASE = '';

// Store admin password after successful login
let currentAdminPassword = null;

// DOM Elements - Sections
const welcomeSection = document.getElementById('welcome-section');
const setupSection = document.getElementById('setup-section');
const loginSection = document.getElementById('login-section');
const revealSection = document.getElementById('reveal-section');
const adminLoginSection = document.getElementById('admin-login-section');
const adminSection = document.getElementById('admin-section');

// Status bar
const statusBar = document.getElementById('status-bar');
const participantStatus = document.getElementById('participant-status');

// Welcome elements
const goToSetupBtn = document.getElementById('go-to-setup-btn');
const goToLoginBtn = document.getElementById('go-to-login-btn');
const adminPanelBtn = document.getElementById('admin-panel-btn');

// Setup elements
const setupEmail = document.getElementById('setup-email');
const setupPassword = document.getElementById('setup-password');
const setupBtn = document.getElementById('setup-btn');
const setupMessage = document.getElementById('setup-message');
const backFromSetupBtn = document.getElementById('back-from-setup-btn');

// Login elements
const loginEmail = document.getElementById('login-email');
const loginPassword = document.getElementById('login-password');
const loginBtn = document.getElementById('login-btn');
const loginError = document.getElementById('login-error');
const backToWelcomeBtn = document.getElementById('back-to-welcome-btn');

// Reveal elements
const giverName = document.getElementById('giver-name');
const receiverName = document.getElementById('receiver-name');
const logoutBtn = document.getElementById('logout-btn');

// Admin Login elements
const adminLoginPassword = document.getElementById('admin-login-password');
const adminLoginBtn = document.getElementById('admin-login-btn');
const adminLoginMessage = document.getElementById('admin-login-message');
const backFromAdminLoginBtn = document.getElementById('back-from-admin-login-btn');

// Admin elements
const adminParticipantCount = document.getElementById('admin-participant-count');
const adminGameStatus = document.getElementById('admin-game-status');
const addParticipantName = document.getElementById('add-participant-name');
const addParticipantEmail = document.getElementById('add-participant-email');
const addParticipantBtn = document.getElementById('add-participant-btn');
const participantsList = document.getElementById('participants-list');
const participantsDisplay = document.getElementById('participants-display');
const shuffleBtn = document.getElementById('shuffle-btn');
const resetBtn = document.getElementById('reset-btn');
const adminMessage = document.getElementById('admin-message');
const adminLogoutBtn = document.getElementById('admin-logout-btn');

// Helper Functions
function showSection(section) {
    welcomeSection.classList.add('hidden');
    setupSection.classList.add('hidden');
    loginSection.classList.add('hidden');
    revealSection.classList.add('hidden');
    adminLoginSection.classList.add('hidden');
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
            participantStatus.textContent = `Game Started! ${data.participantCount} participants - Login to see your match!`;
            statusBar.style.background = 'rgba(0, 255, 0, 0.2)';
        } else {
            participantStatus.textContent = `${data.participantCount} participants registered - Waiting for game to start`;
            statusBar.style.background = 'rgba(255, 215, 0, 0.2)';
        }

        return data;
    } catch (error) {
        console.error('Error updating status:', error);
        participantStatus.textContent = 'Unable to connect to server';
        statusBar.style.background = 'rgba(255, 0, 0, 0.2)';
        return null;
    }
}

// Set password for participant
async function setPassword() {
    const email = setupEmail.value.trim();
    const password = setupPassword.value;

    if (!email) {
        showMessage(setupMessage, 'Please enter your email', 'error');
        return;
    }

    if (!password || password.length < 4) {
        showMessage(setupMessage, 'Password must be at least 4 characters', 'error');
        return;
    }

    setupBtn.disabled = true;
    setupBtn.textContent = 'Setting up...';
    hideMessage(setupMessage);

    try {
        const response = await fetch(`${API_BASE}/api/set-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to set password');
        }

        showMessage(setupMessage, data.message, 'success');
        setupEmail.value = '';
        setupPassword.value = '';

    } catch (error) {
        showMessage(setupMessage, error.message, 'error');
    } finally {
        setupBtn.disabled = false;
        setupBtn.textContent = 'Set Password';
    }
}

// Login and reveal assignment
async function login() {
    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    if (!email) {
        showMessage(loginError, 'Please enter your email', 'error');
        return;
    }

    if (!password) {
        showMessage(loginError, 'Please enter your password', 'error');
        return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = 'Looking up...';
    hideMessage(loginError);

    try {
        const response = await fetch(`${API_BASE}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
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
        loginBtn.textContent = 'Reveal My Match';
    }
}

// Admin login
async function adminLogin() {
    const password = adminLoginPassword.value;

    if (!password) {
        showMessage(adminLoginMessage, 'Please enter admin password', 'error');
        return;
    }

    adminLoginBtn.disabled = true;
    adminLoginBtn.textContent = 'Verifying...';
    hideMessage(adminLoginMessage);

    try {
        const response = await fetch(`${API_BASE}/api/admin/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ adminPassword: password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Invalid password');
        }

        // Store admin password for subsequent requests
        currentAdminPassword = password;
        adminLoginPassword.value = '';

        // Load admin data and show admin panel
        await loadAdminData();
        showSection(adminSection);

    } catch (error) {
        showMessage(adminLoginMessage, error.message, 'error');
    } finally {
        adminLoginBtn.disabled = false;
        adminLoginBtn.textContent = 'Access Admin Panel';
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
        adminGameStatus.textContent = statusData.isShuffled ? 'Started' : 'Not Started';

        if (participantsData.participants && participantsData.participants.length > 0) {
            participantsDisplay.innerHTML = participantsData.participants
                .map(p => `<li>${p.name} (${p.email}) ${p.hasPassword ? '- Password Set' : '- No Password'}</li>`)
                .join('');
            participantsList.classList.remove('hidden');
        } else {
            participantsList.classList.add('hidden');
        }

        // Disable shuffle if already started
        shuffleBtn.disabled = statusData.isShuffled;
        if (statusData.isShuffled) {
            shuffleBtn.textContent = 'Already Shuffled';
        }

    } catch (error) {
        console.error('Error loading admin data:', error);
    }
}

// Add participant (Admin)
async function addParticipant() {
    const name = addParticipantName.value.trim();
    const email = addParticipantEmail.value.trim();

    if (!currentAdminPassword) {
        showMessage(adminMessage, 'Session expired. Please login again.', 'error');
        return;
    }

    if (!name) {
        showMessage(adminMessage, 'Please enter participant name', 'error');
        return;
    }

    if (!email) {
        showMessage(adminMessage, 'Please enter participant email', 'error');
        return;
    }

    addParticipantBtn.disabled = true;
    addParticipantBtn.textContent = 'Adding...';
    hideMessage(adminMessage);

    try {
        const response = await fetch(`${API_BASE}/api/admin/add-participant`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ adminPassword: currentAdminPassword, name, email })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to add participant');
        }

        showMessage(adminMessage, data.message, 'success');
        addParticipantName.value = '';
        addParticipantEmail.value = '';
        updateStatus();
        loadAdminData();

    } catch (error) {
        showMessage(adminMessage, error.message, 'error');
    } finally {
        addParticipantBtn.disabled = false;
        addParticipantBtn.textContent = 'Add Participant';
    }
}

// Shuffle assignments (Admin)
async function shuffleAssignments() {
    if (!currentAdminPassword) {
        showMessage(adminMessage, 'Session expired. Please login again.', 'error');
        return;
    }

    if (!confirm('Are you sure you want to generate assignments? This will close registration.')) {
        return;
    }

    shuffleBtn.disabled = true;
    shuffleBtn.textContent = 'Shuffling...';
    hideMessage(adminMessage);

    try {
        const response = await fetch(`${API_BASE}/api/shuffle`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ adminPassword: currentAdminPassword })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to shuffle');
        }

        showMessage(adminMessage, data.message, 'success');
        shuffleBtn.textContent = 'Already Shuffled';
        updateStatus();
        loadAdminData();

    } catch (error) {
        showMessage(adminMessage, error.message, 'error');
        shuffleBtn.disabled = false;
        shuffleBtn.textContent = 'Shuffle & Generate Assignments';
    }
}

// Reset game (Admin)
async function resetGame() {
    if (!currentAdminPassword) {
        showMessage(adminMessage, 'Session expired. Please login again.', 'error');
        return;
    }

    if (!confirm('WARNING: This will delete ALL participants and assignments. Are you sure?')) {
        return;
    }

    if (!confirm('This action cannot be undone. Click OK to confirm...')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/reset`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ adminPassword: currentAdminPassword })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Failed to reset');
        }

        showMessage(adminMessage, 'Game reset successfully!', 'success');
        shuffleBtn.disabled = false;
        shuffleBtn.textContent = 'Shuffle & Generate Assignments';
        updateStatus();
        loadAdminData();

    } catch (error) {
        showMessage(adminMessage, error.message, 'error');
    }
}

// Admin logout
function adminLogout() {
    currentAdminPassword = null;
    hideMessage(adminMessage);
    addParticipantName.value = '';
    addParticipantEmail.value = '';
    showSection(welcomeSection);
}

// Event Listeners

// Welcome section
goToSetupBtn.addEventListener('click', () => {
    showSection(setupSection);
});

goToLoginBtn.addEventListener('click', () => {
    showSection(loginSection);
});

adminPanelBtn.addEventListener('click', () => {
    showSection(adminLoginSection);
});

// Setup section
setupBtn.addEventListener('click', setPassword);
setupEmail.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') setupPassword.focus();
});
setupPassword.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') setPassword();
});
backFromSetupBtn.addEventListener('click', () => {
    hideMessage(setupMessage);
    setupEmail.value = '';
    setupPassword.value = '';
    showSection(welcomeSection);
});

// Login section
loginBtn.addEventListener('click', login);
loginEmail.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') loginPassword.focus();
});
loginPassword.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') login();
});
backToWelcomeBtn.addEventListener('click', () => {
    hideMessage(loginError);
    loginEmail.value = '';
    loginPassword.value = '';
    showSection(welcomeSection);
});

// Reveal section
logoutBtn.addEventListener('click', () => {
    loginEmail.value = '';
    loginPassword.value = '';
    showSection(welcomeSection);
});

// Admin Login section
adminLoginBtn.addEventListener('click', adminLogin);
adminLoginPassword.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') adminLogin();
});
backFromAdminLoginBtn.addEventListener('click', () => {
    hideMessage(adminLoginMessage);
    adminLoginPassword.value = '';
    showSection(welcomeSection);
});

// Admin section
addParticipantBtn.addEventListener('click', addParticipant);
shuffleBtn.addEventListener('click', shuffleAssignments);
resetBtn.addEventListener('click', resetGame);
adminLogoutBtn.addEventListener('click', adminLogout);

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    updateStatus();
    showSection(welcomeSection);
});
