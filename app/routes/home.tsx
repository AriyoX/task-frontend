import React, { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import axios, { AxiosError } from 'axios';
import '../app.css';

// The base URL for our Spring Boot API
const API_URL = 'http://localhost:8080/api/tasks';

type Task = {
  id: number;
  title: string;
  description: string;
  dueDate: string; // ISO date string
  completed: boolean;
};

type PagedResponse<T> = {
  content: T[];
  pageable: {
    pageNumber: number;
    pageSize: number;
  };
  totalElements: number;
  totalPages: number;
  last: boolean;
  first: boolean;
};

export default function Home() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Helper function to extract error messages from backend response
  const getErrorMessage = (error: unknown): string => {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;
      
      // Handle validation errors (400 Bad Request)
      if (axiosError.response?.status === 400 && axiosError.response?.data) {
        const errorData = axiosError.response.data as any;
        
        // If it's a validation error object with field-specific messages
        if (typeof errorData === 'object' && !errorData.message) {
          const fieldErrors = Object.entries(errorData)
            .map(([field, message]) => `${field}: ${message}`)
            .join('; ');
          return fieldErrors || 'Validation failed';
        }
        
        // If it's an error object with a message
        if (errorData.message) {
          return errorData.message;
        }
        
        // If it's a string message
        if (typeof errorData === 'string') {
          return errorData;
        }
      }
      
      // Handle other HTTP errors
      if (axiosError.response?.status === 404) {
        return 'Task not found';
      }
      
      if (axiosError.response?.status === 500) {
        return 'Server error. Please try again later.';
      }
      
      // Handle network errors
      if (axiosError.code === 'NETWORK_ERROR' || !axiosError.response) {
        return 'Network error. Please check your connection and ensure the backend server is running.';
      }
      
      // Generic HTTP error
      return `Error: ${axiosError.response?.status || 'Unknown'} - ${axiosError.message}`;
    }
    
    // Handle non-Axios errors
    if (error instanceof Error) {
      return error.message;
    }
    
    return 'An unexpected error occurred';
  };

  // useEffect hook to fetch tasks when the component mounts
  useEffect(() => {
    fetchTasks();
  }, []);

  // --- API Functions ---

  const fetchTasks = async () => {
    try {
      setError(null);
      const response = await axios.get<PagedResponse<Task>>(API_URL);
      // Extract the content array from the paginated response
      setTasks(response.data.content);
    } catch (error) {
      console.error("Error fetching tasks:", error);
      setError(getErrorMessage(error));
    }
  };

  const addTask = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // Prevent form from reloading the page
    
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    
    // Client-side validation
    if (!trimmedTitle) {
      setError("Title cannot be empty");
      return;
    }
    
    if (trimmedTitle.length > 100) {
      setError("Title cannot be longer than 100 characters");
      return;
    }
    
    if (trimmedDescription.length > 1000) {
      setError("Description cannot be longer than 1000 characters");
      return;
    }
    
    if (dueDate) {
      const selectedDate = new Date(dueDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Reset time to compare dates only
      
      if (selectedDate < today) {
        setError("Due date must be in the present or future");
        return;
      }
    }

    try {
      setIsLoading(true);
      setError(null);
      
      const newTask = { 
        title: trimmedTitle, 
        description: trimmedDescription,
        dueDate: dueDate || null,
        completed: false 
      };
      const response = await axios.post<Task>(API_URL, newTask);
      
      // Optimistically update the UI
      setTasks(prevTasks => [...prevTasks, response.data]);
      setTitle(''); // Clear the input fields
      setDescription('');
      setDueDate('');
    } catch (error) {
      console.error("Error adding task:", error);
      setError(getErrorMessage(error));
      // Optionally refetch tasks to ensure consistency
      fetchTasks();
    } finally {
      setIsLoading(false);
    }
  };
  
  const toggleTaskCompletion = async (id: number, completed: boolean) => {
    try {
      setError(null);
      
      // Find the task to get the complete task data
      const taskToUpdate = tasks.find(task => task.id === id);
      if (!taskToUpdate) return;
      
      // Optimistically update the UI
      setTasks(prevTasks => 
        prevTasks.map(task => 
          task.id === id ? { ...task, completed: !completed } : task
        )
      );
      
      // Send the complete task object to the backend
      await axios.put(`${API_URL}/${id}`, { 
        title: taskToUpdate.title,
        description: taskToUpdate.description,
        dueDate: taskToUpdate.dueDate,
        completed: !completed 
      });
    } catch (error) {
      console.error("Error updating task:", error);
      setError(getErrorMessage(error));
      // Revert the optimistic update
      fetchTasks();
    }
  };

  const deleteTask = async (id: number) => {
    try {
      setError(null);
      // Optimistically update the UI
      setTasks(prevTasks => prevTasks.filter(task => task.id !== id));
      
      await axios.delete(`${API_URL}/${id}`);
    } catch (error) {
      console.error("Error deleting task:", error);
      setError(getErrorMessage(error));
      // Revert the optimistic update
      fetchTasks();
    }
  };

  // --- JSX for Rendering ---

  return (
    <div className="app">
      <h1>✨ Task List</h1>
      
      {error && (
        <div className="error-container">
          <div className="error-header">
            <span>⚠️ Error</span>
            <button 
              className="error-close"
              onClick={() => setError(null)}
              aria-label="Close error"
            >
              ×
            </button>
          </div>
          <div className="error-message">
            {error.split(';').map((msg, index) => (
              <div key={index} className="error-item">
                {msg.trim()}
              </div>
            ))}
          </div>
        </div>
      )}
      
      <form onSubmit={addTask} className="task-form">
        <div className="input-group">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Task title..."
            disabled={isLoading}
            autoFocus
            maxLength={100}
          />
          <div className="char-counter">
            {title.length}/100
          </div>
        </div>
        
        <div className="input-group">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Task description (optional)..."
            disabled={isLoading}
            rows={3}
            maxLength={1000}
          />
          <div className="char-counter">
            {description.length}/1000
          </div>
        </div>
        
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          disabled={isLoading}
        />
        <button type="submit" disabled={isLoading || !title.trim()}>
          {isLoading ? 'Adding...' : 'Add Task'}
        </button>
      </form>
      
      <ul className="task-list">
        {tasks.map((task) => (
          <li key={task.id} className={task.completed ? 'completed' : ''}>
            <div className="task-content">
              <div 
                className="task-title"
                onClick={() => toggleTaskCompletion(task.id, task.completed)}
              >
                {task.title}
              </div>
              {task.description && (
                <div className="task-description">
                  {task.description}
                </div>
              )}
              {task.dueDate && (
                <div className="task-due-date">
                  Due: {new Date(task.dueDate).toLocaleDateString()}
                </div>
              )}
            </div>
            <button onClick={() => deleteTask(task.id)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
