import React, { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { fetchTasksAsync, setTasks } from '../store/tasksSlice';
import { fetchTasksFromServer, deleteTaskOnServer } from '../api/tasksApi';

export default function TaskList({ onEdit, sortBy }) {
    const tasks = useSelector(s => s.tasks.items);
    const loading = useSelector(s => s.tasks.loading);
    const error = useSelector(s => s.tasks.error);
    const dispatch = useDispatch();

    useEffect(() => {
        const asyncAction = fetchTasksAsync(fetchTasksFromServer);
        asyncAction(dispatch);
    }, [dispatch]);

    useEffect(() => {
        // Check for due tasks every minute
        const checkDueTasks = () => {
            const now = new Date();
            (tasks || []).forEach(task => {
                if (task.dueDate) {
                    const dueDateTime = new Date(task.dueDate);
                    const timeDiff = dueDateTime.getTime() - now.getTime();

                    // Alert if task is due within the current minute (0 to 60 seconds in the future)
                    if (timeDiff > 0 && timeDiff <= 60000) {
                        alert(`Task "${task.title}" is due now!`);
                    }
                }
            });
        };

        checkDueTasks(); // Check immediately
        const timer = setInterval(checkDueTasks, 60000); // Check every minute

        return () => clearInterval(timer);
    }, [tasks]);

    async function handleDelete(id, title) {
        if (!window.confirm(`Are you sure you want to delete the task "${title}"?\n\nThis action cannot be undone.`)) {
            return;
        }

        try {
            await deleteTaskOnServer(id);
            // after delete, refresh list
            const list = await fetchTasksFromServer();
            dispatch(setTasks(list));
        } catch (err) {
            console.error(err);
            alert('Failed to delete on server: ' + (err.message || err));
        }
    }

    function handleEdit(task) {
        if (window.confirm(`Edit task "${task.title}"?`)) {
            onEdit && onEdit(task);
        }
    }

    function formatDateTime(dateStr) {
        if (!dateStr) return '';
        const dt = new Date(dateStr);
        const date = dt.toLocaleDateString();
        const time = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `${date} ${time}`;
    }

    function getStatusColor(dueDate) {
        if (!dueDate) return 'gray';
        const due = new Date(dueDate);
        const now = new Date();

        // If the exact date-time has passed, red
        if (due <= now) return 'red';

        // If due date-time is in the future, green
        return 'green';
    }

    function getPriorityValue(priority) {
        // Handle both string and numeric priority values
        if (typeof priority === 'number') {
            return priority;
        }
        const priorityStr = String(priority || '').toLowerCase();
        const priorityMap = {
            'low': 0,
            'normal': 1,
            'medium': 1,
            'high': 2,
            'critical': 3
        };
        return priorityMap[priorityStr] ?? 1;
    }

    function getPriorityLabel(priority) {
        // Convert numeric priority to label for display
        if (typeof priority === 'number') {
            const labels = ['Low', 'Normal', 'High', 'Critical'];
            return labels[priority] || 'Normal';
        }
        return String(priority || 'Normal');
    }

    // Sort tasks based on sortBy prop
    const sortedTasks = [...(tasks || [])].sort((a, b) => {
        if (sortBy === 'time') {
            // Primary: time, Secondary: priority
            const dateA = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
            const dateB = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
            if (dateA !== dateB) return dateA - dateB;
            // Secondary sort by priority (high to low)
            return getPriorityValue(b.priority) - getPriorityValue(a.priority);
        } else {
            // Primary: priority (high to low), Secondary: time
            const priorityA = getPriorityValue(a.priority);
            const priorityB = getPriorityValue(b.priority);
            if (priorityA !== priorityB) {
                return priorityB - priorityA; // Descending (high priority first)
            }
            // Secondary sort by time (ascending)
            const dateA = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
            const dateB = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
            return dateA - dateB;
        }
    });

    if (loading) return <div>Loading tasks...</div>;
    if (error) return <div className="error">Error: {error}</div>;
    if (!sortedTasks || sortedTasks.length === 0) return <div>No tasks yet</div>;

    return (
        <div className="task-list">
            {sortedTasks.map(t => (
                <div key={t.id || Math.random()} className="task-card">
                    <div className="task-card-header">
                        <h3 className="task-card-title">
                            <span
                                style={{
                                    display: 'inline-block',
                                    width: '10px',
                                    height: '10px',
                                    borderRadius: '50%',
                                    backgroundColor: getStatusColor(t.dueDate),
                                    marginRight: '8px',
                                    verticalAlign: 'middle'
                                }}
                            ></span>
                            {t.title}
                        </h3>
                        <div className="task-card-buttons">
                            <button onClick={() => handleEdit(t)}>Edit</button>
                            <button onClick={() => handleDelete(t.id, t.title)}>Delete</button>
                        </div>
                    </div>
                    <div className="task-card-body">
                        <p><strong>Description:</strong> {t.description}</p>
                        <p><strong>Due:</strong> {formatDateTime(t.dueDate)}</p>
                        <p><strong>Priority:</strong> {getPriorityLabel(t.priority)}</p>
                        <p><strong>User:</strong> {t.user?.fullName}</p>
                        <p><strong>Email:</strong> {t.user?.email}</p>
                        <p><strong>Phone:</strong> {t.user?.telephone}</p>
                        <p style={{ gridColumn: '1 / -1' }}><strong>Tags:</strong> {Array.isArray(t.tags) ? t.tags.map(x => x.name || x).filter(x => x).join(', ') : ''}</p>
                    </div>
                </div>
            ))}
        </div>
    );
}
