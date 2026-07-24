// ================================================================
//  КЛЮЧИ ДЛЯ ХРАНЕНИЯ
// ================================================================

const KEYS = {
    EMPLOYEES: 'app_employees',
    POSITIONS: 'app_positions',
    SHIFTS: 'app_shifts'
};

// ================================================================
//  ДАННЫЕ
// ================================================================

let employees = [];
let positions = {};
let shifts = {};
let currentShiftId = null;

// ================================================================
//  ИНИЦИАЛИЗАЦИЯ
// ================================================================

function init() {
    loadData();

    const today = new Date().toISOString().split('T')[0];
    document.getElementById('shiftDate').value = today;

    populatePositionSelects();

    renderEmployees();
    renderPositions();
    renderShiftsList();
    renderRecentShifts();
    updateStats();
    renderEmergencySelect();

    const shiftIds = Object.keys(shifts);
    if (shiftIds.length > 0) {
        currentShiftId = shiftIds[0];
        renderShift();
        renderShiftDisplay();
    }

    // Theme
    document.getElementById('themeToggle').addEventListener('change', toggleTheme);

    // Navigation
    document.querySelectorAll('.menu-item[data-tab]').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Employees
    document.getElementById('addEmployeeForm').addEventListener('submit', addEmployee);
    document.getElementById('empSearch').addEventListener('input', renderEmployees);
    document.getElementById('empFilterPosition').addEventListener('change', renderEmployees);

    // Positions
    document.getElementById('addPositionBtn').addEventListener('click', addPosition);

    // Shifts
    document.getElementById('createShiftBtn').addEventListener('click', createShift);
    document.getElementById('openAddModalBtn').addEventListener('click', openAddModal);
    document.getElementById('clearShiftBtn').addEventListener('click', clearShift);
    document.getElementById('deleteShiftBtn').addEventListener('click', deleteShift);
    document.getElementById('closeModal').addEventListener('click', closeModal);
    document.getElementById('addSelectedBtn').addEventListener('click', addSelectedToShift);
    document.getElementById('selectAllBtn').addEventListener('click', selectAllInModal);

    // Modal search and filter
    document.getElementById('modalSearch').addEventListener('input', renderModalList);
    document.getElementById('modalFilterPosition').addEventListener('change', renderModalList);

    // Export
    document.getElementById('exportExcelBtn').addEventListener('click', exportExcel);
    document.getElementById('exportEmergencyBtn').addEventListener('click', exportEmergency);
    document.getElementById('printShiftBtn').addEventListener('click', printShift);

    // Emergency
    document.getElementById('emergencyLoadBtn').addEventListener('click', loadEmergency);
    document.getElementById('emergencyPrintBtn').addEventListener('click', printEmergency);

    // Backup
    document.getElementById('backupDownloadBtn').addEventListener('click', downloadBackup);
    document.getElementById('backupRestoreBtn').addEventListener('click', restoreBackup);
    document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);
    document.getElementById('exportJsonBtn').addEventListener('click', exportJson);

    document.getElementById('addModal').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) closeModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });

    if (localStorage.getItem('app_theme') === 'dark') {
        document.body.classList.add('dark');
        document.getElementById('themeToggle').checked = true;
    }

    console.log('✅ Эвакуационный центр загружен');
}

// ================================================================
//  ЗАГРУЗКА / СОХРАНЕНИЕ ДАННЫХ
// ================================================================

function loadData() {
    try {
        employees = JSON.parse(localStorage.getItem(KEYS.EMPLOYEES)) || [];
        positions = JSON.parse(localStorage.getItem(KEYS.POSITIONS)) || {};
        shifts = JSON.parse(localStorage.getItem(KEYS.SHIFTS)) || {};
    } catch {
        employees = [];
        positions = {};
        shifts = {};
    }
}

function saveData() {
    localStorage.setItem(KEYS.EMPLOYEES, JSON.stringify(employees));
    localStorage.setItem(KEYS.POSITIONS, JSON.stringify(positions));
    localStorage.setItem(KEYS.SHIFTS, JSON.stringify(shifts));
    updateStats();
}

// ================================================================
//  ТЕМА
// ================================================================

function toggleTheme() {
    document.body.classList.toggle('dark');
    localStorage.setItem('app_theme', document.body.classList.contains('dark') ? 'dark' : 'light');
}

// ================================================================
//  НАВИГАЦИЯ
// ================================================================

function switchTab(tab) {
    document.querySelectorAll('.menu-item[data-tab]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.querySelectorAll('.tab-content').forEach(el => {
        el.classList.toggle('active', el.id === 'tab-' + tab);
    });

    if (tab === 'employees') renderEmployees();
    if (tab === 'positions') renderPositions();
    if (tab === 'shifts') {
        renderShiftsList();
        if (currentShiftId && shifts[currentShiftId]) {
            renderShift();
            renderShiftDisplay();
        }
    }
    if (tab === 'emergency') {
        renderEmergencySelect();
    }
    if (tab === 'dashboard') {
        renderRecentShifts();
        updateStats();
    }
}

// ================================================================
//  ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ================================================================

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 4);
}

function getEmployeeById(id) {
    return employees.find(e => e.id === id);
}

function getRelativesString(empId) {
    const emp = getEmployeeById(empId);
    if (!emp || !emp.relatives || emp.relatives.length === 0) return '';
    return emp.relatives.map(r => `${r.name} (${r.phone})`).join('; ');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showToast(text, color = '#2563eb') {
    const el = document.getElementById('toast');
    el.textContent = text;
    el.style.background = color;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 3000);
}

// ================================================================
//  РАБОТА С ДОЛЖНОСТЯМИ
// ================================================================

function populatePositionSelects() {
    const selects = ['empPosition', 'empFilterPosition'];
    selects.forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;
        const current = select.value;
        select.innerHTML = '<option value="">-- Без должности --</option>';
        Object.keys(positions).sort().forEach(name => {
            const opt = document.createElement('option');
            opt.value = name;
            opt.textContent = name;
            select.appendChild(opt);
        });
        if (current && positions[current]) select.value = current;
    });
}

function addPosition() {
    const name = document.getElementById('posName').value.trim();
    const schedules = document.getElementById('posSchedules').value.trim();

    if (!name) {
        showToast('Введите название должности!', '#f59e0b');
        return;
    }

    if (positions[name]) {
        showToast('Такая должность уже существует', '#f59e0b');
        return;
    }

    const scheduleList = schedules ? schedules.split(',').map(s => s.trim()).filter(s => s) : [];
    positions[name] = scheduleList;
    saveData();

    document.getElementById('posName').value = '';
    document.getElementById('posSchedules').value = '';

    populatePositionSelects();
    renderPositions();
    showToast(`✅ Должность "${name}" добавлена`, '#16a34a');
}

function deletePosition(name) {
    if (!confirm(`Удалить должность "${name}"?`)) return;
    delete positions[name];
    saveData();
    populatePositionSelects();
    renderPositions();
    showToast('🗑 Должность удалена', '#dc2626');
}

function renderPositions() {
    const container = document.getElementById('positionList');
    const names = Object.keys(positions);

    if (names.length === 0) {
        container.innerHTML = '<div class="empty-text">Нет добавленных должностей</div>';
        return;
    }

    container.innerHTML = names.sort().map(name => `
        <div class="position-card">
            <div class="pos-name">${escapeHtml(name)}</div>
            <div class="pos-schedules">
                ${positions[name].length > 0 ? positions[name].join(' • ') : 'Нет графиков'}
            </div>
            <div class="pos-actions">
                <button class="btn btn-danger btn-sm" onclick="deletePosition('${name}')"><i class="fa-solid fa-trash"></i></button>
            </div>
        </div>
    `).join('');
}

function getSchedulesForPosition(position) {
    return positions[position] || [];
}

// ================================================================
//  РАБОТА С СОТРУДНИКАМИ
// ================================================================

function addEmployee(e) {
    e.preventDefault();

    const fullName = document.getElementById('empName').value.trim();
    const position = document.getElementById('empPosition').value;
    const phone = document.getElementById('empPhone').value.trim();
    const relName = document.getElementById('empRelName').value.trim();
    const relPhone = document.getElementById('empRelPhone').value.trim();

    if (!fullName || !phone) {
        showToast('Заполните ФИО и телефон!', '#dc2626');
        return;
    }

    if (employees.find(e => e.fullName === fullName && e.phone === phone)) {
        showToast('Такой сотрудник уже есть', '#f59e0b');
        return;
    }

    const newEmployee = {
        id: generateId(),
        fullName: fullName,
        position: position || '',
        phone: phone,
        relatives: []
    };

    if (relName && relPhone) {
        newEmployee.relatives.push({ name: relName, phone: relPhone });
    }

    employees.push(newEmployee);
    saveData();

    document.getElementById('empName').value = '';
    document.getElementById('empPhone').value = '';
    document.getElementById('empRelName').value = '';
    document.getElementById('empRelPhone').value = '';

    renderEmployees();
    showToast('✅ Сотрудник добавлен', '#16a34a');
}

function deleteEmployee(id) {
    let inUse = false;
    Object.keys(shifts).forEach(key => {
        if (shifts[key].people.find(p => p.id === id)) inUse = true;
    });

    if (inUse) {
        if (!confirm('Сотрудник используется в сменах. Удалить из базы и из всех смен?')) return;
        Object.keys(shifts).forEach(key => {
            shifts[key].people = shifts[key].people.filter(p => p.id !== id);
        });
    } else {
        if (!confirm('Удалить сотрудника из базы?')) return;
    }

    employees = employees.filter(e => e.id !== id);
    saveData();

    renderEmployees();
    renderShift();
    renderShiftsList();
    showToast('🗑 Сотрудник удалён', '#dc2626');
}

function renderEmployees() {
    const search = document.getElementById('empSearch').value.toLowerCase().trim();
    const filterPos = document.getElementById('empFilterPosition').value;

    let filtered = employees;

    if (search) {
        filtered = filtered.filter(e =>
            e.fullName.toLowerCase().includes(search) ||
            e.phone.includes(search) ||
            (e.position && e.position.toLowerCase().includes(search))
        );
    }

    if (filterPos) {
        filtered = filtered.filter(e => e.position === filterPos);
    }

    const container = document.getElementById('employeeList');

    if (filtered.length === 0) {
        container.innerHTML = '<div class="empty-text">Нет сотрудников</div>';
        return;
    }

    container.innerHTML = filtered.map(e => `
        <div class="employee-card">
            <div class="info">
                <div class="name">${escapeHtml(e.fullName)}</div>
                <div class="details">${escapeHtml(e.position || 'Без должности')} — ${escapeHtml(e.phone)}</div>
                ${e.relatives.length > 0 ? `<div class="relatives">👤 ${e.relatives.map(r => escapeHtml(r.name) + ' (' + escapeHtml(r.phone) + ')').join('; ')}</div>` : ''}
            </div>
            <div class="actions">
                <button class="edit-btn" onclick="editEmployee('${e.id}')" title="Редактировать"><i class="fa-solid fa-pen"></i></button>
                <button class="delete-btn" onclick="deleteEmployee('${e.id}')" title="Удалить"><i class="fa-solid fa-trash"></i></button>
            </div>
        </div>
    `).join('');
}

function editEmployee(id) {
    const emp = getEmployeeById(id);
    if (!emp) return;

    document.getElementById('empName').value = emp.fullName;
    document.getElementById('empPosition').value = emp.position || '';
    document.getElementById('empPhone').value = emp.phone;
    document.getElementById('empRelName').value = emp.relatives.length > 0 ? emp.relatives[0].name : '';
    document.getElementById('empRelPhone').value = emp.relatives.length > 0 ? emp.relatives[0].phone : '';

    employees = employees.filter(e => e.id !== id);
    saveData();
    renderEmployees();

    document.getElementById('empName').focus();
    showToast('✏️ Редактируйте и нажмите "Добавить"', '#2563eb');
}

// ================================================================
//  РАБОТА СО СМЕНАМИ
// ================================================================

function createShift() {
    const date = document.getElementById('shiftDate').value;
    const name = document.getElementById('shiftName').value.trim() || 'Основная';

    if (!date) {
        showToast('Выберите дату!', '#f59e0b');
        return;
    }

    const shiftId = date + '_' + name;

    if (shifts[shiftId]) {
        showToast('Такая смена уже существует', '#f59e0b');
        return;
    }

    shifts[shiftId] = {
        id: shiftId,
        date: date,
        name: name,
        people: []
    };

    saveData();
    currentShiftId = shiftId;

    renderShiftsList();
    renderShift();
    renderShiftDisplay();
    showToast('✅ Смена создана', '#16a34a');
}

function loadShift(id) {
    if (!shifts[id]) return;
    currentShiftId = id;
    renderShift();
    renderShiftDisplay();
    renderShiftsList();
}

function renderShiftsList() {
    const container = document.getElementById('shiftsList');
    const ids = Object.keys(shifts);

    if (ids.length === 0) {
        container.innerHTML = '<span class="empty-text">Нет смен</span>';
        return;
    }

    ids.sort((a, b) => {
        const dateA = shifts[a].date || '';
        const dateB = shifts[b].date || '';
        return dateB.localeCompare(dateA);
    });

    container.innerHTML = ids.map(id => {
        const s = shifts[id];
        const isActive = id === currentShiftId;
        const count = s.people ? s.people.length : 0;
        return `<div class="shift-tag ${isActive ? 'active' : ''}" onclick="loadShift('${id}')">
            <span class="shift-date">📅 ${s.date}</span>
            <span class="shift-name">${s.name}</span>
            <span class="shift-count">${count} чел.</span>
        </div>`;
    }).join('');
}

function renderShiftDisplay() {
    const el = document.getElementById('shiftDisplay');
    if (!currentShiftId || !shifts[currentShiftId]) {
        el.innerHTML = 'Выберите смену';
        return;
    }

    const s = shifts[currentShiftId];
    el.innerHTML = `
        <span class="date">📅 ${s.date}</span>
        <span class="name">${s.name}</span>
        <span style="color:var(--text-light);font-weight:400;">— ${s.people.length} чел.</span>
    `;
}

function renderShift() {
    const body = document.getElementById('shiftBody');

    if (!currentShiftId || !shifts[currentShiftId]) {
        body.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-faint);padding:30px;">Нет активной смены</td></tr>`;
        return;
    }

    const people = shifts[currentShiftId].people || [];

    if (people.length === 0) {
        body.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-faint);padding:30px;">Нет сотрудников. Нажмите "Добавить сотрудников"</td></tr>`;
        return;
    }

    body.innerHTML = people.map((p, i) => {
        const rels = getRelativesString(p.id);
        const schedules = getSchedulesForPosition(p.position);
        const timeOptions = schedules.length > 0 ?
            schedules.map(t => `<option value="${t}" ${p.time === t ? 'selected' : ''}>${t}</option>`).join('') :
            '';

        return `<tr class="${p.present ? 'present' : 'absent'}">
            <td>${i + 1}</td>
            <td><strong>${escapeHtml(p.fullName)}</strong></td>
            <td>${escapeHtml(p.position || '-')}</td>
            <td><a href="tel:${p.phone}" class="phone-link">${escapeHtml(p.phone)}</a></td>
            <td class="relatives-cell">${rels || '-'}</td>
            <td>
                ${schedules.length > 0 ?
                    `<select class="time-input" onchange="updateShiftTime('${p.id}', this.value)">
                        <option value="">-- Выберите --</option>
                        ${timeOptions}
                    </select>` :
                    `<input type="text" class="time-input" value="${p.time || ''}" placeholder="08:00-20:00" onchange="updateShiftTime('${p.id}', this.value)">`
                }
            </td>
            <td>
                <button class="status-btn ${p.present ? 'present' : 'absent'} small" onclick="togglePresent('${p.id}')">
                    ${p.present ? '✅ На месте' : '❌ Отсутствует'}
                </button>
            </td>
            <td>
                <span class="remove-from-shift" onclick="removeFromShift('${p.id}')" title="Убрать">&times;</span>
            </td>
        </tr>`;
    }).join('');
}

function updateShiftTime(id, value) {
    if (!currentShiftId || !shifts[currentShiftId]) return;
    const person = shifts[currentShiftId].people.find(p => p.id === id);
    if (person) {
        person.time = value;
        saveData();
    }
}

function togglePresent(id) {
    if (!currentShiftId || !shifts[currentShiftId]) return;
    const person = shifts[currentShiftId].people.find(p => p.id === id);
    if (person) {
        person.present = !person.present;
        saveData();
        renderShift();
        updateStats();
    }
}

function removeFromShift(id) {
    if (!currentShiftId || !shifts[currentShiftId]) return;
    shifts[currentShiftId].people = shifts[currentShiftId].people.filter(p => p.id !== id);
    saveData();
    renderShift();
    renderShiftsList();
    showToast('Удалён из смены', '#f59e0b');
}

function clearShift() {
    if (!currentShiftId || !shifts[currentShiftId]) {
        showToast('Нет активной смены', '#f59e0b');
        return;
    }
    if (!confirm('Очистить смену?')) return;
    shifts[currentShiftId].people = [];
    saveData();
    renderShift();
    renderShiftsList();
    showToast('🗑 Смена очищена', '#f59e0b');
}

function deleteShift() {
    if (!currentShiftId || !shifts[currentShiftId]) {
        showToast('Нет активной смены', '#f59e0b');
        return;
    }
    if (!confirm(`Удалить смену "${shifts[currentShiftId].name}"?`)) return;

    delete shifts[currentShiftId];

    const ids = Object.keys(shifts);
    if (ids.length > 0) {
        currentShiftId = ids[0];
    } else {
        currentShiftId = null;
    }

    saveData();
    renderShiftsList();
    renderShift();
    renderShiftDisplay();
    showToast('🗑 Смена удалена', '#dc2626');
}

// ================================================================
//  МОДАЛКА: ДОБАВЛЕНИЕ В СМЕНУ (с фильтром по должности)
// ================================================================

function openAddModal() {
    if (employees.length === 0) {
        showToast('Сначала добавьте сотрудников в базу!', '#f59e0b');
        return;
    }

    if (!currentShiftId || !shifts[currentShiftId]) {
        showToast('Сначала создайте смену!', '#f59e0b');
        return;
    }

    populateModalFilter();

    document.getElementById('modalSearch').value = '';
    renderModalList();
    document.getElementById('addModal').classList.add('active');
}

function populateModalFilter() {
    const select = document.getElementById('modalFilterPosition');
    if (!select) return;
    const current = select.value;
    select.innerHTML = '<option value="">Все должности</option>';
    const posSet = new Set();
    employees.forEach(e => {
        if (e.position) posSet.add(e.position);
    });
    [...posSet].sort().forEach(pos => {
        const opt = document.createElement('option');
        opt.value = pos;
        opt.textContent = pos;
        select.appendChild(opt);
    });
    if (current && posSet.has(current)) select.value = current;
}

function renderModalList() {
    const search = document.getElementById('modalSearch').value.toLowerCase().trim();
    const positionFilter = document.getElementById('modalFilterPosition')?.value || '';
    const inShift = shifts[currentShiftId].people.map(p => p.id);

    let filtered = employees;

    if (search) {
        filtered = filtered.filter(e =>
            e.fullName.toLowerCase().includes(search) ||
            e.phone.includes(search)
        );
    }

    if (positionFilter) {
        filtered = filtered.filter(e => e.position === positionFilter);
    }

    const container = document.getElementById('modalList');

    const countEl = document.getElementById('modalCount');
    if (countEl) {
        const available = filtered.filter(e => !inShift.includes(e.id)).length;
        countEl.textContent = `${filtered.length} сотрудников (${available} доступно)`;
    }

    if (filtered.length === 0) {
        container.innerHTML = '<div style="text-align:center;color:var(--text-faint);padding:30px;">Ничего не найдено</div>';
        return;
    }

    container.innerHTML = filtered.map(e => {
        const already = inShift.includes(e.id);
        const relCount = e.relatives ? e.relatives.length : 0;
        return `<div class="employee-item ${already ? 'already' : ''}">
            <div class="info">
                <span class="name">${escapeHtml(e.fullName)}</span>
                ${e.position ? `<span class="position">(${escapeHtml(e.position)})</span>` : ''}
                <span class="phone">${escapeHtml(e.phone)}</span>
                ${relCount > 0 ? `<span class="relatives-indicator">👤 ${relCount}</span>` : ''}
            </div>
            <input type="checkbox" class="checkbox" data-id="${e.id}" ${already ? 'disabled' : ''}>
        </div>`;
    }).join('');
}

function selectAllInModal() {
    document.querySelectorAll('#modalList .checkbox:not(:disabled)').forEach(cb => cb.checked = true);
}

function addSelectedToShift() {
    if (!currentShiftId || !shifts[currentShiftId]) {
        showToast('Нет активной смены!', '#dc2626');
        return;
    }

    const selected = document.querySelectorAll('#modalList .checkbox:checked');
    if (selected.length === 0) {
        showToast('Выберите сотрудников!', '#f59e0b');
        return;
    }

    let added = 0;
    selected.forEach(cb => {
        const emp = getEmployeeById(cb.dataset.id);
        if (emp && !shifts[currentShiftId].people.find(p => p.id === emp.id)) {
            shifts[currentShiftId].people.push({
                id: emp.id,
                fullName: emp.fullName,
                position: emp.position || '',
                phone: emp.phone,
                time: '',
                present: false
            });
            added++;
        }
    });

    if (added === 0) {
        showToast('Все выбранные уже в смене', '#f59e0b');
        return;
    }

    saveData();
    closeModal();
    renderShift();
    renderShiftsList();
    showToast(`✅ Добавлено ${added} сотрудников`, '#16a34a');
}

function closeModal() {
    document.getElementById('addModal').classList.remove('active');
}

// ================================================================
//  ЭКСТРЕННЫЙ РЕЖИМ
// ================================================================

function renderEmergencySelect() {
    const select = document.getElementById('emergencyShiftSelect');
    const current = select.value;
    select.innerHTML = '<option value="">-- Выберите смену --</option>';

    const ids = Object.keys(shifts);
    ids.sort((a, b) => {
        const dateA = shifts[a].date || '';
        const dateB = shifts[b].date || '';
        return dateB.localeCompare(dateA);
    });

    ids.forEach(id => {
        const s = shifts[id];
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = `${s.date} — ${s.name} (${s.people.length} чел.)`;
        select.appendChild(opt);
    });

    if (current && shifts[current]) select.value = current;
}

function loadEmergency() {
    const id = document.getElementById('emergencyShiftSelect').value;
    if (!id || !shifts[id]) {
        showToast('Выберите смену!', '#f59e0b');
        return;
    }

    const shift = shifts[id];
    const container = document.getElementById('emergencyContent');
    const body = document.getElementById('emergencyBody');
    const title = document.getElementById('emergencyTitle');
    const total = document.getElementById('emergencyTotal');
    const present = document.getElementById('emergencyPresent');
    const absent = document.getElementById('emergencyAbsent');

    container.style.display = 'block';
    title.textContent = `📅 ${shift.date} — ${shift.name}`;

    const people = shift.people || [];
    const presentCount = people.filter(p => p.present).length;
    const absentCount = people.length - presentCount;

    total.textContent = people.length;
    present.textContent = presentCount;
    absent.textContent = absentCount;

    if (people.length === 0) {
        body.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--text-faint);padding:30px;">Нет сотрудников в смене</td></tr>`;
        return;
    }

    body.innerHTML = people.map((p, i) => {
        const emp = getEmployeeById(p.id);
        const rel = emp && emp.relatives.length > 0 ? emp.relatives[0] : null;
        return `<tr class="${p.present ? 'present' : 'absent'}">
            <td>${i + 1}</td>
            <td><strong>${escapeHtml(p.fullName)}</strong></td>
            <td>${escapeHtml(p.position || '-')}</td>
            <td><a href="tel:${p.phone}">${escapeHtml(p.phone)}</a></td>
            <td>${rel ? escapeHtml(rel.name) : '-'}</td>
            <td>${rel ? '<a href="tel:' + escapeHtml(rel.phone) + '">' + escapeHtml(rel.phone) + '</a>' : '-'}</td>
            <td>
                <button class="status-btn ${p.present ? 'present' : 'absent'} small" onclick="emergencyToggle('${id}', '${p.id}')">
                    ${p.present ? '✅ На месте' : '❌ Отсутствует'}
                </button>
            </td>
        </tr>`;
    }).join('');
}

function emergencyToggle(shiftId, empId) {
    if (!shifts[shiftId]) return;
    const person = shifts[shiftId].people.find(p => p.id === empId);
    if (person) {
        person.present = !person.present;
        saveData();
        loadEmergency();
        renderShift();
        renderShiftsList();
        updateStats();
    }
}

// ================================================================
//  ПЕЧАТЬ ЭКСТРЕННОГО СПИСКА
// ================================================================

function printEmergency() {
    const content = document.getElementById('emergencyContent');
    if (!content || content.style.display === 'none') {
        showToast('Сначала загрузите смену в экстренном режиме!', '#f59e0b');
        return;
    }

    const originalBody = document.body.innerHTML;
    const originalTitle = document.title;

    const printContainer = document.createElement('div');
    printContainer.className = 'print-container';
    printContainer.innerHTML = `
        <style>
            body { font-family: 'Segoe UI', Arial, sans-serif; padding: 20px; color: #1a1a2e; background: white; }
            .print-container { max-width: 1200px; margin: 0 auto; }
            .print-header { text-align: center; margin-bottom: 20px; border-bottom: 3px solid #dc2626; padding-bottom: 15px; }
            .print-header h1 { font-size: 24px; margin: 0; color: #dc2626; }
            .print-header .sub { font-size: 16px; color: #555; margin-top: 5px; }
            .print-stats { display: flex; justify-content: center; gap: 30px; margin: 15px 0; font-size: 15px; }
            .print-stats .green { color: #16a34a; font-weight: 700; }
            .print-stats .red { color: #dc2626; font-weight: 700; }
            .print-stats .total { font-weight: 700; }
            .print-table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 10px; }
            .print-table th { background: #f1f5f9; padding: 10px 12px; text-align: left; font-weight: 600; border: 1px solid #ddd; font-size: 12px; text-transform: uppercase; }
            .print-table td { padding: 8px 12px; border: 1px solid #ddd; vertical-align: middle; }
            .print-table .present-row { background: #f0fdf4; }
            .print-table .absent-row { background: #fef2f2; }
            .print-table .status-badge { display: inline-block; padding: 2px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; }
            .print-table .status-badge.present { background: #16a34a; color: white; }
            .print-table .status-badge.absent { background: #dc2626; color: white; }
            .print-footer { margin-top: 30px; text-align: center; font-size: 12px; color: #999; border-top: 1px solid #ddd; padding-top: 15px; }
            .print-table .phone-link { color: #2563eb; text-decoration: none; }
            @media print { body { margin: 0; padding: 15px; } }
        </style>
        <div class="print-header">
            <h1>🚨 ЭКСТРЕННЫЙ СПИСОК</h1>
            <div class="sub" id="printTitle">${document.getElementById('emergencyTitle')?.textContent || 'Смена'}</div>
        </div>
        <div class="print-stats">
            <span>Всего: <span class="total" id="printTotal">0</span></span>
            <span>✅ На месте: <span class="green" id="printPresent">0</span></span>
            <span>❌ Отсутствуют: <span class="red" id="printAbsent">0</span></span>
        </div>
        <table class="print-table">
            <thead>
                <tr>
                    <th>#</th>
                    <th>ФИО</th>
                    <th>Должность</th>
                    <th>Телефон</th>
                    <th>Родственник</th>
                    <th>Телефон род.</th>
                    <th>Статус</th>
                </tr>
            </thead>
            <tbody id="printBody">
                ${document.getElementById('emergencyBody')?.innerHTML || ''}
            </tbody>
        </table>
        <div class="print-footer">
            Сформировано: ${new Date().toLocaleString('ru-RU')}
        </div>
    `;

    const sourceBody = document.getElementById('emergencyBody');
    const targetBody = printContainer.querySelector('#printBody');
    if (sourceBody && targetBody) {
        targetBody.innerHTML = sourceBody.innerHTML;
    }

    const total = document.getElementById('emergencyTotal')?.textContent || '0';
    const present = document.getElementById('emergencyPresent')?.textContent || '0';
    const absent = document.getElementById('emergencyAbsent')?.textContent || '0';
    printContainer.querySelector('#printTotal').textContent = total;
    printContainer.querySelector('#printPresent').textContent = present;
    printContainer.querySelector('#printAbsent').textContent = absent;

    document.body.innerHTML = '';
    document.body.appendChild(printContainer);
    window.print();
    document.body.innerHTML = originalBody;
    document.title = originalTitle;
    init();
}

// ================================================================
//  СТАТИСТИКА
// ================================================================

function updateStats() {
    document.getElementById('statEmployees').textContent = employees.length;
    document.getElementById('statShifts').textContent = Object.keys(shifts).length;

    let present = 0;
    let absent = 0;
    Object.keys(shifts).forEach(key => {
        const people = shifts[key].people || [];
        present += people.filter(p => p.present).length;
        absent += people.filter(p => !p.present).length;
    });

    document.getElementById('statPresent').textContent = present;
    document.getElementById('statAbsent').textContent = absent;
}

function renderRecentShifts() {
    const container = document.getElementById('recentShifts');
    const ids = Object.keys(shifts);

    if (ids.length === 0) {
        container.innerHTML = '<span class="empty-text">Нет созданных смен</span>';
        return;
    }

    ids.sort((a, b) => {
        const dateA = shifts[a].date || '';
        const dateB = shifts[b].date || '';
        return dateB.localeCompare(dateA);
    });

    const recent = ids.slice(0, 5);
    container.innerHTML = recent.map(id => {
        const s = shifts[id];
        return `<div class="recent-item" style="cursor:pointer;" onclick="loadShift('${id}');switchTab('shifts')">
            <span class="date">📅 ${s.date}</span>
            <span>${s.name}</span>
            <span class="count">${s.people.length} чел.</span>
        </div>`;
    }).join('');
}

// ================================================================
//  ЭКСПОРТ / ИМПОРТ
// ================================================================

function exportExcel() {
    if (!currentShiftId || !shifts[currentShiftId]) {
        showToast('Нет активной смены!', '#dc2626');
        return;
    }

    const shift = shifts[currentShiftId];
    if (shift.people.length === 0) {
        showToast('Нет данных для экспорта!', '#dc2626');
        return;
    }

    const data = [
        ['СПИСОК ВЫХОДА СОТРУДНИКОВ НА РАБОТУ', '', '', '', '', '', ''],
        [`Дата: ${shift.date}, Смена: ${shift.name}`, '', '', '', '', '', ''],
        [],
        ['№', 'ФИО', 'Должность', 'Телефон', 'Родственники', 'Время', 'Статус']
    ];

    shift.people.forEach((p, i) => {
        const rels = getRelativesString(p.id);
        data.push([
            i + 1,
            p.fullName,
            p.position || '',
            p.phone,
            rels || '',
            p.time || '',
            p.present ? 'На месте' : 'Отсутствует'
        ]);
    });

    const present = shift.people.filter(p => p.present).length;
    const total = shift.people.length;
    data.push([]);
    data.push([`Всего: ${total}, На месте: ${present}, Отсутствуют: ${total - present}`]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws['!cols'] = [{ wch: 6 }, { wch: 30 }, { wch: 20 }, { wch: 15 }, { wch: 35 }, { wch: 16 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Смена');

    XLSX.writeFile(wb, `табель_${shift.date}_${shift.name}.xlsx`);
    showToast('📥 Excel скачан!', '#16a34a');
}

function exportEmergency() {
    if (!currentShiftId || !shifts[currentShiftId]) {
        showToast('Нет активной смены!', '#dc2626');
        return;
    }

    const shift = shifts[currentShiftId];
    const absent = shift.people.filter(p => !p.present);

    if (absent.length === 0) {
        showToast('🎉 Все на месте!', '#16a34a');
        return;
    }

    const data = [
        ['🆘 ЭКСТРЕННЫЙ СПИСОК ОТСУТСТВУЮЩИХ'],
        [`Дата: ${shift.date}, Смена: ${shift.name}`],
        [],
        ['№', 'ФИО', 'Должность', 'Телефон', 'Родственники', 'Время']
    ];

    absent.forEach((p, i) => {
        const rels = getRelativesString(p.id);
        data.push([
            i + 1,
            p.fullName,
            p.position || '',
            p.phone,
            rels || '',
            p.time || ''
        ]);
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws['!cols'] = [{ wch: 6 }, { wch: 30 }, { wch: 20 }, { wch: 15 }, { wch: 35 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Экстренный');

    XLSX.writeFile(wb, `эвакуация_${shift.date}_${shift.name}.xlsx`);
    showToast('🆘 Экстренный список скачан!', '#dc2626');
}

function printShift() {
    if (!currentShiftId || !shifts[currentShiftId]) {
        showToast('Нет активной смены!', '#f59e0b');
        return;
    }
    window.print();
}

function downloadBackup() {
    const data = {
        version: '1.0',
        date: new Date().toISOString(),
        employees: employees,
        positions: positions,
        shifts: shifts
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evacuation_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('📥 Бэкап скачан', '#16a34a');
}

function restoreBackup() {
    const input = document.getElementById('backupFileInput');
    if (!input.files.length) {
        showToast('Выберите файл!', '#f59e0b');
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);

            if (!data.employees || !data.positions || !data.shifts) {
                showToast('Неверный формат файла!', '#dc2626');
                return;
            }

            if (!confirm('Восстановить данные из бэкапа? Текущие данные будут заменены.')) return;

            employees = data.employees || [];
            positions = data.positions || {};
            shifts = data.shifts || {};

            saveData();
            populatePositionSelects();
            renderEmployees();
            renderPositions();
            renderShiftsList();
            renderRecentShifts();
            updateStats();
            renderEmergencySelect();

            if (Object.keys(shifts).length > 0) {
                currentShiftId = Object.keys(shifts)[0];
                renderShift();
                renderShiftDisplay();
            }

            input.value = '';
            showToast('✅ Данные восстановлены', '#16a34a');
        } catch (error) {
            showToast('Ошибка чтения файла: ' + error.message, '#dc2626');
        }
    };
    reader.readAsText(input.files[0]);
}

function exportCsv() {
    if (employees.length === 0) {
        showToast('Нет данных для экспорта', '#f59e0b');
        return;
    }

    let csv = 'ФИО,Должность,Телефон,Родственник,Телефон родственника\n';
    employees.forEach(e => {
        const rel = e.relatives.length > 0 ? e.relatives[0] : { name: '', phone: '' };
        csv += `"${e.fullName}","${e.position || ''}","${e.phone}","${rel.name}","${rel.phone}"\n`;
    });

    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `employees_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('📥 CSV скачан', '#16a34a');
}

function exportJson() {
    const data = {
        version: '1.0',
        date: new Date().toISOString(),
        employees: employees,
        positions: positions,
        shifts: shifts
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `export_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('📥 JSON скачан', '#16a34a');
}

// ================================================================
//  ЗАПУСК
// ================================================================

document.addEventListener('DOMContentLoaded', init);