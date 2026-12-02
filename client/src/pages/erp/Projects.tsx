import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import { FolderGit2, CheckCircle2, Clock, Calendar, Plus, Trash2, Pencil, CheckSquare, Bug, Layers } from 'lucide-react';
import ERPNavigation from '../../components/ERPNavigation';

interface KanbanItem {
  id: string;
  content: string;
  tag: string;
  tagColor: string;
}

const initialColumns: Record<string, { name: string; items: KanbanItem[] }> = {
  todo: {
    name: 'To Do',
    items: [
      { id: '1', content: 'Fix inventory sync latency on checkout', tag: 'P1', tagColor: 'bg-red-100 text-red-700' },
      { id: '2', content: 'Update dependencies for React 19', tag: 'Chore', tagColor: 'bg-gray-100 text-gray-700' }
    ]
  },
  inProgress: {
    name: 'In Progress',
    items: [
      { id: '3', content: 'Implement ReactFlow Journeys', tag: 'Feature', tagColor: 'bg-blue-100 text-blue-700' }
    ]
  },
  done: {
    name: 'Done',
    items: [
      { id: '4', content: 'Unify duplicate ERP & HR modules', tag: 'Arch', tagColor: 'bg-purple-100 text-purple-700' }
    ]
  }
};

export default function Projects() {
  const location = useLocation();
  const initialTab = (new URLSearchParams(location.search).get('tab') as any) || 'projects';
  const [activeTab, setActiveTab] = useState<'projects' | 'tasks' | 'kanban'>(
    ['projects', 'tasks', 'kanban'].includes(initialTab) ? initialTab : 'projects'
  );

  useEffect(() => {
    const t = new URLSearchParams(location.search).get('tab') as any;
    if (t && ['projects', 'tasks', 'kanban'].includes(t)) setActiveTab(t);
  }, [location.search]);

  // Projects State
  const [projects, setProjects] = useState<any[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [showEditProjectModal, setShowEditProjectModal] = useState(false);
  const [editingProject, setEditingProject] = useState<any>(null);
  const [projectForm, setProjectForm] = useState({ name: '', description: '', status: 'Planning', startDate: '', endDate: '' });

  // Tasks State
  const [tasks, setTasks] = useState<any[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showEditTaskModal, setShowEditTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<any>(null);
  const [taskForm, setTaskForm] = useState({ title: '', description: '', status: 'Pending', dueDate: '' });

  // Sprint & Bug Kanban State
  const [columns, setColumns] = useState(initialColumns);
  const [newIssueText, setNewIssueText] = useState('');
  const [newIssueTag, setNewIssueTag] = useState('Bug');

  const userStr = localStorage.getItem('user');
  const currentUser = userStr ? JSON.parse(userStr) : null;

  const fetchProjects = async () => {
    try {
      const res = await axios.get('/api/erp/projects');
      setProjects(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingProjects(false);
    }
  };

  const fetchTasks = async () => {
    try {
      const res = await axios.get('/api/os/tasks');
      setTasks(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingTasks(false);
    }
  };

  useEffect(() => {
    fetchProjects();
    fetchTasks();
  }, []);

  // Project Handlers
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('/api/erp/projects', projectForm);
      setShowProjectModal(false);
      setProjectForm({ name: '', description: '', status: 'Planning', startDate: '', endDate: '' });
      fetchProjects();
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenEditProject = (p: any) => {
    setEditingProject(p);
    setProjectForm({
      name: p.name,
      description: p.description || '',
      status: p.status,
      startDate: p.startDate ? p.startDate.split('T')[0] : '',
      endDate: p.endDate ? p.endDate.split('T')[0] : ''
    });
    setShowEditProjectModal(true);
  };

  const handleEditProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    try {
      await axios.put(`/api/erp/projects/${editingProject.id}`, projectForm);
      setShowEditProjectModal(false);
      fetchProjects();
    } catch (err) {
      alert('Failed to update project');
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!window.confirm('Delete this project?')) return;
    await axios.delete(`/api/erp/projects/${id}`);
    fetchProjects();
  };

  // Task Handlers
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('/api/os/tasks', { ...taskForm, userId: currentUser?.id });
      setShowTaskModal(false);
      setTaskForm({ title: '', description: '', status: 'Pending', dueDate: '' });
      fetchTasks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenEditTask = (t: any) => {
    setEditingTask(t);
    setTaskForm({
      title: t.title,
      description: t.description || '',
      status: t.status,
      dueDate: t.dueDate ? t.dueDate.split('T')[0] : ''
    });
    setShowEditTaskModal(true);
  };

  const handleEditTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    try {
      await axios.put(`/api/os/tasks/${editingTask.id}`, taskForm);
      setShowEditTaskModal(false);
      fetchTasks();
    } catch (err) {
      alert('Failed to update task');
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!confirm('Delete this task?')) return;
    await axios.delete(`/api/os/tasks/${id}`);
    fetchTasks();
  };

  // Kanban Handlers
  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const { source, destination } = result;
    if (source.droppableId !== destination.droppableId) {
      const sourceCol = columns[source.droppableId];
      const destCol = columns[destination.droppableId];
      const sourceItems = [...sourceCol.items];
      const destItems = [...destCol.items];
      const [removed] = sourceItems.splice(source.index, 1);
      destItems.splice(destination.index, 0, removed);
      setColumns({
        ...columns,
        [source.droppableId]: { ...sourceCol, items: sourceItems },
        [destination.droppableId]: { ...destCol, items: destItems }
      });
    } else {
      const col = columns[source.droppableId];
      const copied = [...col.items];
      const [removed] = copied.splice(source.index, 1);
      copied.splice(destination.index, 0, removed);
      setColumns({ ...columns, [source.droppableId]: { ...col, items: copied } });
    }
  };

  const handleAddKanbanIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIssueText.trim()) return;
    const tagColors: Record<string, string> = {
      P1: 'bg-red-100 text-red-700',
      Bug: 'bg-rose-100 text-rose-700',
      Feature: 'bg-blue-100 text-blue-700',
      Chore: 'bg-gray-100 text-gray-700'
    };
    const item: KanbanItem = {
      id: Date.now().toString(),
      content: newIssueText.trim(),
      tag: newIssueTag,
      tagColor: tagColors[newIssueTag] || 'bg-blue-100 text-blue-700'
    };
    setColumns(prev => ({
      ...prev,
      todo: { ...prev.todo, items: [item, ...prev.todo.items] }
    }));
    setNewIssueText('');
  };

  const handleDeleteKanbanItem = (colId: string, itemId: string) => {
    setColumns(prev => ({
      ...prev,
      [colId]: { ...prev[colId], items: prev[colId].items.filter(i => i.id !== itemId) }
    }));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Active': return 'bg-blue-100 text-blue-700';
      case 'Completed': return 'bg-green-100 text-green-700';
      case 'On Hold': return 'bg-orange-100 text-orange-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <ERPNavigation />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Layers className="w-6 h-6 text-blue-600" />
            <span>Unified Projects, Tasks & Sprint Kanban</span>
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">Manage strategic projects, operational checklists, and sprint bug boards in one workspace.</p>
        </div>

        <div className="flex items-center gap-2">
          {activeTab === 'projects' && (
            <button onClick={() => setShowProjectModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl flex items-center font-semibold shadow-sm text-sm">
              <Plus className="w-4 h-4 mr-1.5" /> New Project
            </button>
          )}
          {activeTab === 'tasks' && (
            <button onClick={() => setShowTaskModal(true)} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl flex items-center font-semibold shadow-sm text-sm">
              <Plus className="w-4 h-4 mr-1.5" /> Create Task
            </button>
          )}
        </div>
      </div>

      {/* Unified Tabs */}
      <div className="bg-white p-1.5 rounded-2xl border border-gray-200 inline-flex gap-1 shadow-xs">
        <button
          onClick={() => setActiveTab('projects')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${activeTab === 'projects' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'}`}
        >
          <FolderGit2 className="w-4 h-4" /> Projects ({projects.length})
        </button>
        <button
          onClick={() => setActiveTab('tasks')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${activeTab === 'tasks' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'}`}
        >
          <CheckSquare className="w-4 h-4" /> Operational Tasks ({tasks.length})
        </button>
        <button
          onClick={() => setActiveTab('kanban')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${activeTab === 'kanban' ? 'bg-blue-600 text-white shadow-xs' : 'text-gray-600 hover:bg-gray-100'}`}
        >
          <Bug className="w-4 h-4" /> Sprint & Bug Board
        </button>
      </div>

      {/* TAB 1: PROJECTS */}
      {activeTab === 'projects' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {!loadingProjects && projects.length === 0 ? (
            <div className="col-span-full bg-white p-12 rounded-2xl border border-gray-100 text-center">
              <FolderGit2 className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-gray-600">No projects created yet.</p>
            </div>
          ) : projects.map(p => (
            <div key={p.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><FolderGit2 className="w-6 h-6" /></div>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${getStatusColor(p.status)}`}>{p.status}</span>
                    <button onClick={() => handleOpenEditProject(p)} className="text-gray-400 hover:text-blue-600"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => handleDeleteProject(p.id)} className="text-gray-400 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">{p.name}</h3>
                <p className="text-sm text-gray-500 mb-4 line-clamp-2">{p.description}</p>
              </div>
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                <span className="flex items-center"><Calendar className="w-3.5 h-3.5 mr-1" /> {p.startDate ? new Date(p.startDate).toLocaleDateString() : 'TBD'}</span>
                <span className="font-medium text-gray-700">Lead: {p.user?.name || 'Unassigned'}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: OPERATIONAL TASKS */}
      {activeTab === 'tasks' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {['Pending', 'In Progress', 'Completed'].map(statusCol => (
            <div key={statusCol} className="bg-gray-100/70 rounded-2xl p-4">
              <h3 className="font-bold text-gray-700 mb-4 flex items-center justify-between px-2">
                <span>{statusCol}</span>
                <span className="bg-white text-gray-600 text-xs px-2.5 py-1 rounded-full shadow-xs">
                  {tasks.filter(t => t.status === statusCol).length}
                </span>
              </h3>
              <div className="space-y-3">
                {!loadingTasks && tasks.filter(t => t.status === statusCol).map(task => (
                  <div key={task.id} className="bg-white p-4 rounded-xl shadow-xs border border-gray-100">
                    <div className="flex justify-between items-start gap-2">
                      <h4 className="font-bold text-gray-900 text-sm">{task.title}</h4>
                      <div className="flex items-center gap-1">
                        <button onClick={() => handleOpenEditTask(task)} className="p-1 text-gray-400 hover:text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
                        <button onClick={() => handleDeleteTask(task.id)} className="p-1 text-gray-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    {task.description && <p className="text-xs text-gray-500 mt-1">{task.description}</p>}
                    <div className="mt-4 pt-3 border-t border-gray-50 flex items-center justify-between text-xs text-gray-400">
                      <span className="flex items-center"><Clock className="w-3 h-3 mr-1" /> {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date'}</span>
                      <span className="font-medium text-blue-600">{task.user?.name || 'Assignee'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: SPRINT & BUG KANBAN */}
      {activeTab === 'kanban' && (
        <div className="space-y-4">
          <form onSubmit={handleAddKanbanIssue} className="bg-white p-4 rounded-2xl border border-gray-200 flex flex-wrap gap-3 items-center shadow-xs">
            <input
              type="text"
              placeholder="Add sprint task or bug card..."
              value={newIssueText}
              onChange={(e) => setNewIssueText(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-2 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select value={newIssueTag} onChange={(e) => setNewIssueTag(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-xl text-sm bg-white">
              <option value="Bug">Bug</option>
              <option value="P1">P1 Critical</option>
              <option value="Feature">Feature</option>
              <option value="Chore">Chore</option>
            </select>
            <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-bold flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Card
            </button>
          </form>

          <DragDropContext onDragEnd={onDragEnd}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {Object.entries(columns).map(([columnId, column]) => (
                <div key={columnId} className="bg-gray-100/80 rounded-2xl p-4 border border-gray-200 min-h-[420px] flex flex-col">
                  <div className="flex justify-between items-center mb-4 px-1">
                    <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wider">{column.name}</h3>
                    <span className="bg-white text-gray-600 text-xs px-2.5 py-0.5 rounded-full font-bold">{column.items.length}</span>
                  </div>
                  <Droppable droppableId={columnId}>
                    {(provided, snapshot) => (
                      <div
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                        className={`flex-1 space-y-3 rounded-xl p-1 transition-colors ${snapshot.isDraggingOver ? 'bg-blue-50' : ''}`}
                      >
                        {column.items.map((item, index) => (
                          <Draggable key={item.id} draggableId={item.id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`bg-white p-4 rounded-xl border border-gray-200 shadow-xs ${snapshot.isDragging ? 'shadow-lg ring-2 ring-blue-500' : ''}`}
                              >
                                <div className="flex justify-between items-center mb-2">
                                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${item.tagColor}`}>{item.tag}</span>
                                  <button onClick={() => handleDeleteKanbanItem(columnId, item.id)} className="text-gray-300 hover:text-red-500">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <p className="text-sm font-semibold text-gray-900">{item.content}</p>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </div>
              ))}
            </div>
          </DragDropContext>
        </div>
      )}

      {/* PROJECT MODALS */}
      {showProjectModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Create New Project</h3>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <input required placeholder="Project Name" value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} className="w-full border rounded-lg p-2" />
              <textarea placeholder="Description" value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} className="w-full border rounded-lg p-2" />
              <select value={projectForm.status} onChange={e => setProjectForm({ ...projectForm, status: e.target.value })} className="w-full border rounded-lg p-2">
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
              </select>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowProjectModal(false)} className="px-4 py-2 text-gray-600">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditProjectModal && editingProject && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Edit Project</h3>
            <form onSubmit={handleEditProjectSubmit} className="space-y-4">
              <input required value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} className="w-full border rounded-lg p-2" />
              <textarea value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} className="w-full border rounded-lg p-2" />
              <select value={projectForm.status} onChange={e => setProjectForm({ ...projectForm, status: e.target.value })} className="w-full border rounded-lg p-2">
                <option value="Planning">Planning</option>
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
              </select>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowEditProjectModal(false)} className="px-4 py-2 text-gray-600">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK MODALS */}
      {showTaskModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Create Operational Task</h3>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <input required placeholder="Task Title" value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} className="w-full border rounded-lg p-2" />
              <textarea placeholder="Description" value={taskForm.description} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} className="w-full border rounded-lg p-2" />
              <select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })} className="w-full border rounded-lg p-2">
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
              <input type="date" value={taskForm.dueDate} onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })} className="w-full border rounded-lg p-2" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowTaskModal(false)} className="px-4 py-2 text-gray-600">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditTaskModal && editingTask && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md">
            <h3 className="text-lg font-bold mb-4">Edit Task</h3>
            <form onSubmit={handleEditTaskSubmit} className="space-y-4">
              <input required value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} className="w-full border rounded-lg p-2" />
              <textarea value={taskForm.description} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} className="w-full border rounded-lg p-2" />
              <select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })} className="w-full border rounded-lg p-2">
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
              <input type="date" value={taskForm.dueDate} onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })} className="w-full border rounded-lg p-2" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowEditTaskModal(false)} className="px-4 py-2 text-gray-600">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
