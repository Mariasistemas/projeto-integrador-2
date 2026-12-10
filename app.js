const API = '/api/agendamentos';
const form = document.querySelector('#appointmentForm');
const list = document.querySelector('#appointmentList');
const loading = document.querySelector('#loading');
const empty = document.querySelector('#emptyState');
const total = document.querySelector('#totalAppointments');
const message = document.querySelector('#formMessage');
const template = document.querySelector('#appointmentTemplate');
const search = document.querySelector('#searchInput');
const dateFilter = document.querySelector('#dateFilter');
const cancelEditBtn = document.querySelector('#cancelEditBtn');
const formTitle = document.querySelector('#formTitle');
const saveBtn = document.querySelector('#saveBtn');

const fields = ['appointmentId','cliente','telefone','servico','data','hora','status','observacoes']
  .reduce((acc, id) => (acc[id] = document.querySelector('#' + id), acc), {});

function formatDate(value) {
  if (!value) return '';
  const [y,m,d] = value.split('-');
  return `${d}/${m}/${y}`;
}

function setMessage(text, type) {
  message.textContent = text;
  message.className = `message ${type}`;
}
function clearMessage() { message.className = 'message hidden'; message.textContent = ''; }

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details = Array.isArray(payload.details) ? ` ${payload.details.join(' ')}` : '';
    throw new Error((payload.error || 'Erro na operação.') + details);
  }
  return payload;
}

async function loadAppointments() {
  loading.classList.remove('hidden');
  empty.classList.add('hidden');
  list.innerHTML = '';
  const params = new URLSearchParams();
  if (search.value.trim()) params.set('q', search.value.trim());
  if (dateFilter.value) params.set('data', dateFilter.value);
  try {
    const result = await api(`${API}?${params.toString()}`);
    render(result.data || []);
  } catch (err) {
    loading.textContent = 'Não foi possível carregar a agenda: ' + err.message;
  }
}

function render(items) {
  loading.classList.add('hidden');
  total.textContent = items.length;
  if (!items.length) { empty.classList.remove('hidden'); return; }
  empty.classList.add('hidden');

  items.forEach(item => {
    const node = template.content.cloneNode(true);
    node.querySelector('.item-time').textContent = item.hora;
    node.querySelector('.item-date').textContent = formatDate(item.data);
    node.querySelector('.item-client').textContent = item.cliente;
    node.querySelector('.item-service').textContent = item.servico;
    node.querySelector('.item-phone').textContent = item.telefone;
    node.querySelector('.item-note').textContent = item.observacoes || '';
    const badge = node.querySelector('.status-badge');
    badge.textContent = item.status;
    badge.dataset.status = item.status;
    node.querySelector('.edit-btn').addEventListener('click', () => startEdit(item));
    node.querySelector('.delete-btn').addEventListener('click', () => removeAppointment(item));
    list.appendChild(node);
  });
}

function resetForm() {
  form.reset();
  fields.appointmentId.value = '';
  fields.status.value = 'Agendado';
  formTitle.textContent = 'Novo agendamento';
  saveBtn.textContent = 'Salvar agendamento';
  cancelEditBtn.classList.add('hidden');
  clearMessage();
}

function startEdit(item) {
  fields.appointmentId.value = item.id;
  fields.cliente.value = item.cliente;
  fields.telefone.value = item.telefone;
  fields.servico.value = item.servico;
  fields.data.value = item.data;
  fields.hora.value = item.hora;
  fields.status.value = item.status;
  fields.observacoes.value = item.observacoes || '';
  formTitle.textContent = `Editar agendamento #${item.id}`;
  saveBtn.textContent = 'Atualizar agendamento';
  cancelEditBtn.classList.remove('hidden');
  clearMessage();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function removeAppointment(item) {
  if (!confirm(`Excluir o agendamento de ${item.cliente} em ${formatDate(item.data)} às ${item.hora}?`)) return;
  try {
    await api(`${API}/${item.id}`, { method: 'DELETE' });
    if (String(fields.appointmentId.value) === String(item.id)) resetForm();
    await loadAppointments();
  } catch (err) {
    alert(err.message);
  }
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  clearMessage();
  const payload = {
    cliente: fields.cliente.value,
    telefone: fields.telefone.value,
    servico: fields.servico.value,
    data: fields.data.value,
    hora: fields.hora.value,
    status: fields.status.value,
    observacoes: fields.observacoes.value
  };
  const id = fields.appointmentId.value;
  try {
    saveBtn.disabled = true;
    const result = await api(id ? `${API}/${id}` : API, {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(payload)
    });
    resetForm();
    setMessage(result.message, 'success');
    await loadAppointments();
  } catch (err) {
    setMessage(err.message, 'error');
  } finally {
    saveBtn.disabled = false;
  }
});

cancelEditBtn.addEventListener('click', resetForm);
document.querySelector('#refreshBtn').addEventListener('click', loadAppointments);
let debounce;
search.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(loadAppointments, 250); });
dateFilter.addEventListener('change', loadAppointments);

loadAppointments();
