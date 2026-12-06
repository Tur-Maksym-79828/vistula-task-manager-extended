const $ = (id) => document.getElementById(id);

const taskForm = $('task-form');
const titleInput = $('task-title');
const descInput = $('task-description');
const categorySelect = $('task-category');
const submitBtn = $('task-submit');
const cancelBtn = $('task-cancel');
const categoryForm = $('category-form');
const categoryInput = $('category-name');
const filterCategory = $('filter-category');
const filterStatus = $('filter-status');
const listEl = $('task-list');
const statusEl = $('status-message');

let config;
let tasks = [];
let editingId = null;
let latestRequest = 0;

function setStatus(message, type = '') {
  statusEl.textContent = message;
  statusEl.className = type;
}

// Single entry point for the Supabase REST API
async function api(path, options = {}) {
  const res = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: config.supabasePublishableKey,
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
  const text = await res.text();
  if (!res.ok) {
    let detail = text;
    try { detail = JSON.parse(text).message; } catch (e) { /* not JSON */ }
    throw new Error(`${res.status} ${detail}`);
  }
  return text ? JSON.parse(text) : null;
}

const send = (method, path, body) =>
  api(path, { method, body: body && JSON.stringify(body) });

function element(tag, className, text) {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

function fillSelect(select, categories, firstLabel, firstDisabled) {
  const previous = select.value;
  const first = new Option(firstLabel, '');
  first.disabled = firstDisabled;
  select.replaceChildren(first, ...categories.map((c) => new Option(c.name, c.id)));
  select.value = previous;
  if (select.selectedIndex === -1) select.value = '';
}

async function loadCategories() {
  const categories = await api('categories?select=*&order=id.asc');
  fillSelect(categorySelect, categories, 'Choose category…', true);
  fillSelect(filterCategory, categories, 'All categories', false);
  $('category-list').replaceChildren(...categories.map((c) => element('li', '', c.name)));
}

// Filtering is done by the database, e.g. tasks?category_id=eq.1&completed=eq.false
async function loadTasks() {
  const request = ++latestRequest;
  const params = new URLSearchParams({ select: '*,categories(name)', order: 'id.asc' });
  if (filterCategory.value) params.set('category_id', `eq.${filterCategory.value}`);
  if (filterStatus.value) params.set('completed', `eq.${filterStatus.value}`);

  const result = await api(`tasks?${params}`);
  if (request !== latestRequest) return; // a newer filter selection won
  tasks = result;
  render();
}

function render() {
  if (!tasks.length) {
    const filtered = filterCategory.value || filterStatus.value;
    listEl.replaceChildren(element('p', 'empty', filtered ? 'No tasks match the filters.' : 'No tasks yet.'));
    return;
  }
  listEl.replaceChildren(...tasks.map((task) => {
    const item = element('div', 'task-item' + (task.completed ? ' done' : ''), '');
    item.dataset.id = task.id;

    const badges = element('div', 'badges', '');
    badges.append(
      element('span', 'badge category', task.categories?.name ?? 'No category'),
      element('span', 'badge task-status', task.completed ? 'Completed' : 'Incomplete')
    );

    const actions = element('div', 'actions', '');
    for (const [action, label] of [
      ['toggle', task.completed ? 'Mark incomplete' : 'Mark complete'],
      ['edit', 'Edit'],
      ['delete', 'Delete']
    ]) {
      const button = element('button', `${action}-task`, label);
      button.type = 'button';
      button.dataset.action = action;
      actions.append(button);
    }

    item.append(
      element('span', 'task-title', task.title),
      element('span', 'task-description', task.description ?? ''),
      badges,
      actions
    );
    return item;
  }));
}

function resetForm() {
  editingId = null;
  taskForm.reset();
  $('form-heading').textContent = 'New task';
  submitBtn.textContent = 'Add task';
  cancelBtn.hidden = true;
}

// Runs an operation, reports the result and blocks the triggering button meanwhile
async function run(operation, successMessage, button) {
  if (button) button.disabled = true;
  try {
    await operation();
    setStatus(successMessage, successMessage && 'ok');
  } catch (e) {
    setStatus('Operation failed: ' + e.message, 'error');
  } finally {
    if (button) button.disabled = false;
  }
}

taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const body = {
    title: titleInput.value.trim(),
    description: descInput.value.trim() || null,
    category_id: Number(categorySelect.value)
  };
  if (!body.title || !body.category_id) {
    setStatus('Enter a title and choose a category.', 'error');
    return;
  }
  const isNew = editingId === null;
  run(async () => {
    if (isNew) await send('POST', 'tasks', body);
    else await send('PATCH', `tasks?id=eq.${editingId}`, body);
    resetForm();
    await loadTasks();
  }, isNew ? 'Task added.' : 'Task updated.', submitBtn);
});

categoryForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = categoryInput.value.trim();
  if (!name) return;
  run(async () => {
    await send('POST', 'categories', { name });
    categoryForm.reset();
    await loadCategories();
  }, 'Category added.', e.submitter);
});

cancelBtn.addEventListener('click', resetForm);
filterCategory.addEventListener('change', () => run(loadTasks, ''));
filterStatus.addEventListener('change', () => run(loadTasks, ''));

listEl.addEventListener('click', (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const id = Number(button.closest('.task-item').dataset.id);
  const task = tasks.find((t) => t.id === id);
  const { action } = button.dataset;

  if (action === 'edit') {
    editingId = id;
    titleInput.value = task.title;
    descInput.value = task.description ?? '';
    categorySelect.value = task.category_id;
    $('form-heading').textContent = 'Edit task';
    submitBtn.textContent = 'Save changes';
    cancelBtn.hidden = false;
    titleInput.focus();
  } else if (action === 'toggle') {
    run(async () => {
      await send('PATCH', `tasks?id=eq.${id}`, { completed: !task.completed });
      await loadTasks();
    }, 'Status changed.', button);
  } else if (action === 'delete' && confirm(`Delete task "${task.title}"?`)) {
    run(async () => {
      await send('DELETE', `tasks?id=eq.${id}`);
      if (editingId === id) resetForm();
      await loadTasks();
    }, 'Task deleted.', button);
  }
});

run(async () => {
  const res = await fetch('config.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('config.json not found');
  config = await res.json();
  await loadCategories();
  await loadTasks();
}, '');
