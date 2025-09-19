import React, { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import '../app.css';

// The base URL for our Spring Boot API
const API_URL = 'http://localhost:8080/api/tasks';

type Todo = {
  id: number;
  task: string;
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
  const [todos, setTodos] = useState<Todo[]>([]);
  const [task, setTask] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // useEffect hook to fetch todos when the component mounts
  useEffect(() => {
    fetchTodos();
  }, []);

  // --- API Functions ---

  const fetchTodos = async () => {
    try {
      setError(null);
      const response = await axios.get<PagedResponse<Todo>>(API_URL);
      // Extract the content array from the paginated response
      setTodos(response.data.content);
    } catch (error) {
      console.error("Error fetching todos:", error);
      setError("Failed to fetch todos. Make sure the backend server is running.");
    }
  };

  const addTodo = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // Prevent form from reloading the page
    
    const trimmedTask = task.trim();
    if (!trimmedTask) {
      setError("Please enter a task");
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      
      const newTodo = { task: trimmedTask, completed: false };
      const response = await axios.post<Todo>(API_URL, newTodo);
      
      // Optimistically update the UI
      setTodos(prevTodos => [...prevTodos, response.data]);
      setTask(''); // Clear the input field
    } catch (error) {
      console.error("Error adding todo:", error);
      setError("Failed to add todo. Please try again.");
      // Optionally refetch todos to ensure consistency
      fetchTodos();
    } finally {
      setIsLoading(false);
    }
  };
  
  const toggleTodoCompletion = async (id: number, completed: boolean) => {
    try {
      setError(null);
      
      // Find the todo to get the complete task data
      const todoToUpdate = todos.find(todo => todo.id === id);
      if (!todoToUpdate) return;
      
      // Optimistically update the UI
      setTodos(prevTodos => 
        prevTodos.map(todo => 
          todo.id === id ? { ...todo, completed: !completed } : todo
        )
      );
      
      // Send the complete task object to the backend
      await axios.put(`${API_URL}/${id}`, { 
        task: todoToUpdate.task, 
        completed: !completed 
      });
    } catch (error) {
      console.error("Error updating todo:", error);
      setError("Failed to update todo. Please try again.");
      // Revert the optimistic update
      fetchTodos();
    }
  };

  const deleteTodo = async (id: number) => {
    try {
      setError(null);
      // Optimistically update the UI
      setTodos(prevTodos => prevTodos.filter(todo => todo.id !== id));
      
      await axios.delete(`${API_URL}/${id}`);
    } catch (error) {
      console.error("Error deleting todo:", error);
      setError("Failed to delete todo. Please try again.");
      // Revert the optimistic update
      fetchTodos();
    }
  };

  // --- JSX for Rendering ---

  return (
    <div className="app">
      <h1>✨ Todo List</h1>
      
      {error && (
        <div style={{
          background: '#fee2e2',
          color: '#dc2626',
          padding: '12px 16px',
          borderRadius: '8px',
          marginBottom: '20px',
          border: '1px solid #fecaca'
        }}>
          {error}
        </div>
      )}
      
      <form onSubmit={addTodo} className="todo-form">
        <input
          type="text"
          value={task}
          onChange={(e) => setTask(e.target.value)}
          placeholder="What needs to be done?"
          disabled={isLoading}
          autoFocus
        />
        <button type="submit" disabled={isLoading || !task.trim()}>
          {isLoading ? 'Adding...' : 'Add Todo'}
        </button>
      </form>
      
      <ul className="todo-list">
        {todos.map((todo) => (
          <li key={todo.id} className={todo.completed ? 'completed' : ''}>
            <span onClick={() => toggleTodoCompletion(todo.id, todo.completed)}>
              {todo.task}
            </span>
            <button onClick={() => deleteTodo(todo.id)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
