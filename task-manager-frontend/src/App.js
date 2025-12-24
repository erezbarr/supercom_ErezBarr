import React, { useState, useEffect } from 'react';
import './App.css';
import TaskForm from './components/TaskForm';
import TaskList from './components/TaskList';
import { useDispatch } from 'react-redux';
import { fetchTasksAsync } from './store/tasksSlice';
import { fetchTasksFromServer } from './api/tasksApi';

function App() {
    const dispatch = useDispatch();
    const [editingForm, setEditingForm] = useState(null);
    const [currentDateTime, setCurrentDateTime] = useState(new Date());
    const [sortBy, setSortBy] = useState('time'); // 'time' or 'priority'

    useEffect(() => {
        // Clock
        const timer = setInterval(() => {
            setCurrentDateTime(new Date());
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    function handleRefresh() {
        // trigger fetch and ignore promise here
        const action = fetchTasksAsync(fetchTasksFromServer);
        action(dispatch);
    }

    function toggleSort() {
        // primary sort by time or priority
        setSortBy(prev => prev === 'time' ? 'priority' : 'time');
    }

    function formatDateTime(date) {
        const dateStr = date.toLocaleDateString();
        const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        return `${dateStr} ${timeStr}`;
    }

    return (
        <div className="App">
            <header className="App-header">
                <div>
                    <h1 style={{ marginBottom: '4px' }}>Task Manager</h1>
                    <div style={{ fontSize: '0.9rem', opacity: 0.9 }}>{formatDateTime(currentDateTime)}</div>
                </div>
                <div className="header-actions" style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={handleRefresh}>Refresh Tasks</button>
                    <button onClick={toggleSort}>
                        Sort by: {sortBy === 'time' ? 'Time' : 'Priority'}
                    </button>
                </div>
            </header>
            <main className="main-content">
                <div className="container">
                    <section className="left">
                        <h2>Create / Edit Task</h2>
                        <TaskForm existing={editingForm} onSaved={() => setEditingForm(null)} />
                    </section>
                    <section className="right">
                        <h2>Tasks</h2>
                        <TaskList onEdit={(t) => setEditingForm(t)} sortBy={sortBy} />
                    </section>
                </div>
            </main>
        </div>
    );
}

export default App;
