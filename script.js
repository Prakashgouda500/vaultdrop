// Constants for localStorage key
const STORAGE_KEY = 'vaultdrop_files';

// DOM Elements
const dateEl = document.getElementById('current-date');
const totalFilesEl = document.getElementById('total-files');
const totalSizeEl = document.getElementById('total-size');
const lastUploadedEl = document.getElementById('last-uploaded');
const uploadZone = document.getElementById('upload-zone');
const fileInput = document.getElementById('file-input');
const uploadBtn = document.getElementById('upload-btn');
const progressIndicator = document.getElementById('progress-indicator');
const uploadContent = document.querySelector('.upload-content');
const searchInput = document.getElementById('search-input');
const filterSelect = document.getElementById('filter-select');
const fileListEl = document.getElementById('file-list');
const emptyStateEl = document.getElementById('empty-state');
const toastEl = document.getElementById('toast');

// Global state for files
let files = [];

// Initialize the application: sets up dates, loads files from local storage, and initializes UI
function init() {
  // Only run the app logic if we are on the actual app page that contains the date element
  if (!dateEl) return;
  
  updateDate();
  loadFiles();
  setupEventListeners();
  render();
}

// Update the header date dynamically
function updateDate() {
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  dateEl.textContent = new Date().toLocaleDateString(undefined, options);
}

// Load files from localStorage: retrieves the previously saved files from browser storage into the global 'files' array
function loadFiles() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      files = JSON.parse(stored);
    } catch (e) {
      files = [];
      console.error("Error parsing localStorage data");
    }
  } else {
    files = [];
  }
}

// Save files to localStorage: serializes the current 'files' array and saves it, handling quota errors if storage is full
function saveFiles() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
  } catch (e) {
    console.error("Storage quota exceeded", e);
    showToast("❌ Error: Storage limit reached.", 'error');
  }
}

// Setup event listeners for drag/drop, clicks, and inputs: orchestrates the interactive file dropping and upload clicks
function setupEventListeners() {
  uploadZone.addEventListener('click', (e) => {
    if (e.target !== uploadBtn) fileInput.click();
  });
  uploadBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });
  fileInput.addEventListener('change', handleFileSelect);

  uploadZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    uploadZone.classList.add('dragover');
  });
  uploadZone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
  });
  uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadZone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  });

  searchInput.addEventListener('input', renderFileList);
  filterSelect.addEventListener('change', renderFileList);
}

// Handle file selection from input
function handleFileSelect(e) {
  if (e.target.files && e.target.files.length > 0) {
    processFiles(e.target.files);
  }
  e.target.value = '';
}

// Process an array/FileList of files: reads files sequentially, creates an object with a DataURL, and saves it to local memory
async function processFiles(fileList) {
  showProgress();
  
  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    try {
      const dataURL = await readFileAsDataURL(file);
      const newFile = {
        id: crypto.randomUUID ? crypto.randomUUID() : Date.now().toString() + Math.random(),
        name: file.name,
        size: file.size,
        type: file.type || 'unknown',
        uploadedAt: Date.now(),
        dataURL: dataURL
      };
      files.push(newFile);
    } catch (err) {
      console.error("Error reading file", err);
    }
  }
  
  hideProgress();
  saveFiles();
  render();
  showToast("✅ File uploaded", 'success');
}

// Show uploading progress indicator
function showProgress() {
  progressIndicator.classList.remove('hidden');
  uploadContent.style.opacity = '0.3';
}

// Hide uploading progress indicator
function hideProgress() {
  progressIndicator.classList.add('hidden');
  uploadContent.style.opacity = '1';
}

// Read File object as base64 Data URL wrapped in a Promise: utility to convert files into a base64 string for storage
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

// Format bytes into human-readable strings
function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

// Return file category based on MIME type
function getFileCategory(mimeType) {
  if (mimeType.startsWith('image/')) return 'image';
  if (mimeType.startsWith('video/')) return 'video';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.includes('pdf') || mimeType.includes('word') || mimeType.includes('text/') || mimeType.includes('document')) return 'document';
  return 'other';
}

// Get appropriate emoji icon for a file category
function getFileIcon(category) {
  switch(category) {
    case 'image': return '🖼';
    case 'document': return '📄';
    case 'video': return '🎬';
    case 'audio': return '🎵';
    default: return '📦';
  }
}

// Get CSS class suffix for file badge styling
function getBadgeClass(category) {
  return `badge-${category}`;
}

// Render the entire UI (stats and file list): main render loop to update visual elements when state changes
function render() {
  renderStats();
  renderFileList();
}

// Calculate and render summary statistics
function renderStats() {
  totalFilesEl.textContent = files.length;
  
  const totalSize = files.reduce((acc, file) => acc + file.size, 0);
  totalSizeEl.textContent = formatBytes(totalSize);
  
  if (files.length > 0) {
    const mostRecent = Math.max(...files.map(f => f.uploadedAt));
    const d = new Date(mostRecent);
    lastUploadedEl.textContent = d.toLocaleDateString(undefined, {month:'short', day:'numeric'}) + ', ' + d.toLocaleTimeString(undefined, {hour:'2-digit', minute:'2-digit'});
  } else {
    lastUploadedEl.textContent = '-';
  }
}

// Render the list of files based on current search and filter: loops through the filtered data array and builds the DOM file list
function renderFileList() {
  const searchTerm = searchInput.value.toLowerCase();
  const filterVal = filterSelect.value;
  
  let filteredFiles = [...files].sort((a, b) => b.uploadedAt - a.uploadedAt);
  
  if (searchTerm) {
    filteredFiles = filteredFiles.filter(f => f.name.toLowerCase().includes(searchTerm));
  }
  
  if (filterVal !== 'all') {
    filteredFiles = filteredFiles.filter(f => {
      const cat = getFileCategory(f.type);
      if (filterVal === 'images' && cat === 'image') return true;
      if (filterVal === 'documents' && cat === 'document') return true;
      if (filterVal === 'videos' && cat === 'video') return true;
      if (filterVal === 'others' && (cat === 'other' || cat === 'audio')) return true;
      return false;
    });
  }

  fileListEl.innerHTML = '';
  
  const emptySubtextEl = emptyStateEl.querySelector('.empty-subtext');
  if (filteredFiles.length === 0) {
    emptyStateEl.classList.remove('hidden');
    if (files.length > 0) {
        emptyStateEl.querySelector('.empty-text').textContent = "No matches found";
        emptyStateEl.querySelector('.empty-icon').textContent = "🔍";
        if(emptySubtextEl) emptySubtextEl.textContent = "Try adjusting your search or filter";
    } else {
        emptyStateEl.querySelector('.empty-text').textContent = "No files uploaded yet";
        emptyStateEl.querySelector('.empty-icon').textContent = "📭";
        if(emptySubtextEl) emptySubtextEl.textContent = "Drag & drop files above to get started";
    }
  } else {
    emptyStateEl.classList.add('hidden');
    filteredFiles.forEach(file => {
      const card = createFileCard(file);
      fileListEl.appendChild(card);
    });
  }
}

// Create a DOM element for a single file card: dynamically builds the HTML layout for a file item showing its icon, name, and size
function createFileCard(file) {
  const card = document.createElement('div');
  card.className = 'file-card';
  
  const category = getFileCategory(file.type);
  const extMatch = file.name.match(/\.([^.]+)$/);
  const extension = extMatch ? extMatch[1].toUpperCase() : 'FILE';
  
  // Preview area
  const preview = document.createElement('div');
  preview.className = `file-preview preview-${category}`;
  if (category === 'image') {
    const img = document.createElement('img');
    img.src = file.dataURL;
    img.alt = file.name;
    preview.appendChild(img);
  } else {
    preview.textContent = getFileIcon(category);
  }
  
  // Details area
  const details = document.createElement('div');
  details.className = 'file-details';
  
  const nameEl = document.createElement('div');
  nameEl.className = 'file-name';
  nameEl.textContent = file.name;
  nameEl.title = file.name;
  
  const metaEl = document.createElement('div');
  metaEl.className = 'file-meta';
  
  const badge = document.createElement('span');
  badge.className = `file-badge ${getBadgeClass(category)}`;
  badge.textContent = extension.substring(0, 4);
  
  const sizeDateEl = document.createElement('span');
  const d = new Date(file.uploadedAt);
  sizeDateEl.textContent = `• ${formatBytes(file.size)} • ${d.toLocaleDateString()}`;
  
  metaEl.appendChild(badge);
  metaEl.appendChild(sizeDateEl);
  
  details.appendChild(nameEl);
  details.appendChild(metaEl);
  
  // Actions area
  const actions = document.createElement('div');
  actions.className = 'file-actions';
  
  const dlBtn = document.createElement('button');
  dlBtn.className = 'action-btn download-btn';
  dlBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';
  dlBtn.title = 'Download';
  dlBtn.onclick = () => downloadFile(file);
  
  const delBtn = document.createElement('button');
  delBtn.className = 'action-btn delete-btn';
  delBtn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>';
  delBtn.title = 'Delete';
  delBtn.onclick = () => deleteFile(file.id);
  
  actions.appendChild(dlBtn);
  actions.appendChild(delBtn);
  
  card.appendChild(preview);
  card.appendChild(details);
  card.appendChild(actions);
  
  return card;
}

// Trigger a native browser download for the file
function downloadFile(file) {
  const a = document.createElement('a');
  a.href = file.dataURL;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// Delete a file by UUID
function deleteFile(id) {
  if (confirm("Delete this file?")) {
    files = files.filter(f => f.id !== id);
    saveFiles();
    render();
    showToast("🗑 File deleted", 'delete');
  }
}

// Show a temporary toast notification message
function showToast(message, type = 'success') {
  toastEl.textContent = message;
  toastEl.className = `toast toast-${type}`;
  
  // Trigger reflow to restart animation
  void toastEl.offsetWidth;
  
  toastEl.classList.add('show');
  
  if (window.toastTimeout) clearTimeout(window.toastTimeout);
  
  window.toastTimeout = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 2000);
}

// Run init on load
init();

// Adding scroll animation observer for Landing + About pages
document.addEventListener("DOMContentLoaded", () => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.fade-up, .slide-up').forEach(el => observer.observe(el));
});
