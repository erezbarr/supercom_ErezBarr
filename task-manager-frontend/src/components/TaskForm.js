import React, { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { fetchTasksAsync } from '../store/tasksSlice';
import { createTaskOnServer, updateTaskOnServer, fetchTasksFromServer } from '../api/tasksApi';

const defaultUser = { fullName: '', telephone: '', email: '' };
const defaultTask = {
    id: null,
    title: '',
    description: '',
    dueDate: '',
    dueTime: '12:00',
    priority: 'Normal',
    user: { ...defaultUser },
    tags: ['']
};

function priorityToLabel(p) {
    // Convert priority score to label
    if (p == null) return 'Normal';
    if (typeof p === 'number') {
        return p === 0 ? 'Low' : p === 1 ? 'Normal' : p === 2 ? 'High' : 'Critical';
    }
    const s = String(p);
    if (/^\d+$/.test(s)) return priorityToLabel(parseInt(s, 10));
    return s;
}

function normalizeExisting(existing) {
    // Edit DB data to match form fields
    if (!existing) return null;

    let dateStr = '';
    let timeStr = '12:00';

    if (existing.dueDate) {
        const dt = new Date(existing.dueDate);
        // extract YYYY-MM-DD
        dateStr = dt.toISOString().slice(0, 10);
        // extract HH:MM
        timeStr = dt.toTimeString().slice(0, 5);
    }

    const task = {
        id: existing.id ?? null,
        title: existing.title ?? '',
        description: existing.description ?? '',
        dueDate: dateStr,
        dueTime: timeStr,
        priority: priorityToLabel(existing.priority),
        user: existing.user ? { fullName: existing.user.fullName ?? '', telephone: existing.user.telephone ?? '', email: existing.user.email ?? '' } : { ...defaultUser },
        tags: Array.isArray(existing.tags) ? existing.tags.map(t => (typeof t === 'string' ? t : (t.name || ''))).filter(x => x.length > 0) : ['']
    };
    if (task.tags.length === 0) task.tags = [''];
    return task;
}

function validate(task) {
    // validate fields and return errors 
    const errors = {};
    if (!task.title || task.title.trim().length < 3) errors.title = 'Title must be at least 3 characters';
    if (!task.description || task.description.trim().length < 5) errors.description = 'Description must be at least 5 characters';
    if (!task.dueDate) errors.dueDate = 'Due date is required';
    else if (isNaN(Date.parse(task.dueDate))) errors.dueDate = 'Due date must be a valid date';
    if (!task.dueTime || !/^\d{2}:\d{2}$/.test(task.dueTime)) errors.dueTime = 'Due time must be in HH:MM format';
    if (!task.user.fullName || task.user.fullName.trim().length < 3) errors.fullName = 'Full name is required';
    if (!task.user.telephone || task.user.telephone.trim().length < 7) errors.telephone = 'Telephone is required';
    if (!task.user.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(task.user.email)) errors.email = 'Valid email is required';

    // validate tags: check for duplicates (ignore empty tags)
    const nonEmptyTags = (task.tags || []).filter(t => t && t.trim());
    const uniqueTags = new Set(nonEmptyTags.map(t => t.trim().toLowerCase()));
    if (nonEmptyTags.length > uniqueTags.size) {
        errors.tags = 'Duplicate tags are not allowed';
    }

    return errors;
}

export default function TaskForm({ existing, onSaved }) {
    const [task, setTask] = useState(existing ? normalizeExisting(existing) : { ...defaultTask });
    const [errors, setErrors] = useState({});
    const dispatch = useDispatch();

    useEffect(() => {
        setTask(existing ? normalizeExisting(existing) : { ...defaultTask });
        setErrors({});
    }, [existing]);

    function setField(path, value) {
        setTask(prev => {
            const copy = JSON.parse(JSON.stringify(prev));
            const parts = path.split('.');
            let cur = copy;
            for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
            cur[parts[parts.length - 1]] = value;
            return copy;
        });
    }

    function handleAddTag() {
        setTask(t => ({ ...t, tags: [...t.tags, ''] }));
    }
    function handleTagChange(index, value) {
        setTask(t => {
            const tags = [...t.tags];
            tags[index] = value;
            return { ...t, tags };
        });
    }
    function handleRemoveTag(i) {
        setTask(t => ({ ...t, tags: t.tags.filter((_, idx) => idx !== i) }));
    }

    async function handleSubmit(e, saveAsNew = false) {
        // New / Edited Form saved
        e.preventDefault();
        const v = validate(task);
        setErrors(v);
        if (Object.keys(v).length > 0) return;

        // Confirmation prompts
        let confirmMessage = '';
        if (saveAsNew) {
            confirmMessage = `Save "${task.title}" as a new task?`;
        } else if (task.id) {
            confirmMessage = `Update task "${task.title}"?`;
        } else {
            confirmMessage = `Create new task "${task.title}"?`;
        }

        if (!window.confirm(confirmMessage)) {
            return;
        }

        try {
            // Edit data from form to match DB
            const dueDateTimeStr = `${task.dueDate}T${task.dueTime}:00`;

            const payload = {
                id: saveAsNew ? null : task.id,
                title: task.title,
                description: task.description,
                dueDate: dueDateTimeStr,
                priority: task.priority,
                user: task.user,
                tags: (task.tags || []).map(t => (typeof t === 'string' ? { name: t } : { name: t.name || t }))
            };

            if (task.id && !saveAsNew) {
                await updateTaskOnServer(task.id, payload);
            } else {
                await createTaskOnServer(payload);
            }

            // Refresh task list from server after save
            const refreshAction = fetchTasksAsync(fetchTasksFromServer);
            await refreshAction(dispatch);

            setTask({ ...defaultTask });
            if (onSaved) onSaved();
        } catch (err) {
            console.error(err);
            alert('Failed to save task: ' + (err.message || err));
        }
    }

    return (
        <form onSubmit={handleSubmit} className="task-form">
            <div>
                <label>Title</label>
                <input value={task.title} onChange={e => setField('title', e.target.value)} />
                {errors.title && <div className="error">{errors.title}</div>}
            </div>
            <div>
                <label>Description</label>
                <textarea value={task.description} onChange={e => setField('description', e.target.value)} />
                {errors.description && <div className="error">{errors.description}</div>}
            </div>
            <div>
                <label>Due Date</label>
                <input type="date" value={task.dueDate} onChange={e => setField('dueDate', e.target.value)} />
                {errors.dueDate && <div className="error">{errors.dueDate}</div>}
            </div>
            <div>
                <label>Due Time</label>
                <input type="time" value={task.dueTime} onChange={e => setField('dueTime', e.target.value)} />
                {errors.dueTime && <div className="error">{errors.dueTime}</div>}
            </div>
            <div>
                <label>Priority</label>
                <select value={task.priority} onChange={e => setField('priority', e.target.value)}>
                    <option>Low</option>
                    <option>Normal</option>
                    <option>High</option>
                    <option>Critical</option>
                </select>
            </div>
            <fieldset>
                <legend>User Details</legend>
                <div>
                    <label>Full Name</label>
                    <input value={task.user.fullName} onChange={e => setField('user.fullName', e.target.value)} />
                    {errors.fullName && <div className="error">{errors.fullName}</div>}
                </div>
                <div>
                    <label>Telephone</label>
                    <input value={task.user.telephone} onChange={e => setField('user.telephone', e.target.value)} />
                    {errors.telephone && <div className="error">{errors.telephone}</div>}
                </div>
                <div>
                    <label>Email</label>
                    <input value={task.user.email} onChange={e => setField('user.email', e.target.value)} />
                    {errors.email && <div className="error">{errors.email}</div>}
                </div>
            </fieldset>
            <div>
                <label>Tags</label>
                {task.tags.map((t, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                        <select value={t} onChange={e => handleTagChange(i, e.target.value)}>
                            <option value="">-- select tag --</option>
                            <option value="Work">Work</option>
                            <option value="Personal">Personal</option>
                            <option value="Urgent">Urgent</option>
                            <option value="Home">Home</option>
                        </select>
                        <button type="button" onClick={() => handleRemoveTag(i)}>Remove</button>
                    </div>
                ))}
                <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>

                    <button type="button" onClick={handleAddTag}>Add Tag</button>
                    {errors.tags && <div className="error">{errors.tags}</div>}
                </div>
            </div>

            <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                <button type="submit" >Save Task</button>
                {task.id && (
                    <button type="button" onClick={(e) => handleSubmit(e, true)}>Save As New</button>
                )}
            </div>
        </form>
    );
}
