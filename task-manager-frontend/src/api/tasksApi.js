export const API_BASE = process.env.REACT_APP_API_BASE || 'http://localhost:5073/api/tasks';

function normalizePriority(p) {
    // Set score according to prority
    if (p == null) return null;
    if (typeof p === 'number') return p;
    const s = String(p).toLowerCase();
    if (s === 'low') return 0;
    if (s === 'normal') return 1;
    if (s === 'high') return 2;
    if (s === 'critical') return 3;
    // try parse int
    const n = parseInt(p, 10);
    return isNaN(n) ? null : n;
}

async function request(path = '', options = {}) {
    const url = `${API_BASE}${path}`;
    const resp = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        ...options
    });

    if (!resp.ok) {
        const text = await resp.text();
        throw new Error(`API error ${resp.status}: ${text}`);
    }

    // no content
    if (resp.status === 204) return null;
    return await resp.json();
}

export async function fetchTasksFromServer() {
    return await request('');
}

export async function createTaskOnServer(task) {
    // convert tags from strings to objects if needed, filter out empty/blank tags
    const payload = {
        title: task.title,
        description: task.description,
        dueDate: task.dueDate,
        priority: normalizePriority(task.priority),
        user: task.user,
        tags: (task.tags || [])
            .filter(t => t && (typeof t === 'string' ? t.trim() : t.name && t.name.trim()))
            .map(t => typeof t === 'string' ? { name: t.trim() } : { name: (t.name || '').trim() })
    };
    return await request('', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateTaskOnServer(id, task) {
    const payload = {
        id: id,
        title: task.title,
        description: task.description,
        dueDate: task.dueDate,
        priority: normalizePriority(task.priority),
        user: task.user,
        tags: (task.tags || [])
            .filter(t => t && (typeof t === 'string' ? t.trim() : t.name && t.name.trim()))
            .map(t => typeof t === 'string' ? { name: t.trim() } : { name: (t.name || '').trim() })
    };
    return await request(`/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
}

export async function deleteTaskOnServer(id) {
    return await request(`/${id}`, { method: 'DELETE' });
}
