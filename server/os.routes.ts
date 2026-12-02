import express from 'express';
import { PrismaClient } from '@prisma/client';

const router = express.Router();
const prisma = new PrismaClient();

// =======================
// TASKS & WORKFLOWS
// =======================

router.get('/tasks', async (req, res) => {
  try {
    const tasks = await prisma.task.findMany({
      include: {
        user: { select: { name: true } },
        customer: { select: { name: true, company: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

router.post('/tasks', async (req, res) => {
  try {
    const { title, description, status, dueDate, userId, customerId } = req.body;
    const task = await prisma.task.create({
      data: {
        title,
        description,
        status: status || 'Pending',
        dueDate: dueDate ? new Date(dueDate) : null,
        userId,
        customerId: customerId || null
      }
    });
    res.json(task);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create task' });
  }
});

router.put('/tasks/:id', async (req, res) => {
  try {
    const { title, description, status, dueDate, userId } = req.body;
    const task = await prisma.task.update({
      where: { id: req.params.id },
      data: {
        ...(title ? { title } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(status ? { status } : {}),
        ...(dueDate ? { dueDate: new Date(dueDate) } : {}),
        ...(userId ? { userId } : {})
      }
    });
    res.json(task);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update task' });
  }
});

router.delete('/tasks/:id', async (req, res) => {
  try {
    await prisma.task.delete({ where: { id: req.params.id } });
    res.json({ message: 'Task deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete task' });
  }
});

export default router;
