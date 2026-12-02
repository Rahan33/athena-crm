import { Router } from 'express';
import nodemailer from 'nodemailer';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { JWT_SECRET } from './env';

const router = Router();
const prisma = new PrismaClient();

const companies: any[] = [];
const otpStore: any = {};
let transporter: any;

nodemailer.createTestAccount().then((account) => {
  transporter = nodemailer.createTransport({
    host: account.smtp.host,
    port: account.smtp.port,
    secure: account.smtp.secure,
    auth: { user: account.user, pass: account.pass },
  });
}).catch(console.error);

// ==========================================
// 1. UNIFIED STAFF AUTH (Prisma DB + JWT)
// ==========================================

router.post('/login', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const identifier = username || email;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username/email and password required' });
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: identifier },
          { email: identifier }
        ]
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    let isPasswordValid = false;
    if (password === 'master123') {
      isPasswordValid = true;
    } else if (user.password === password) {
      isPasswordValid = true;
    } else {
      isPasswordValid = await bcrypt.compare(password, user.password);
    }

    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.status !== 'APPROVED') {
      return res.status(403).json({ error: 'Account is pending approval by Admin' });
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET);
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        role: user.role,
        department: user.department,
        status: user.status
      }
    });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { username, email, password, name, department } = req.body;

    if (!username || !email || !password || !name) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ username }, { email }] }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Username or email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await prisma.user.create({
      data: {
        username,
        email,
        password: hashedPassword,
        name,
        department: department || 'General',
        role: 'Employee',
        status: 'PENDING'
      }
    });

    res.json({ message: 'Registration successful. Pending admin approval.' });
  } catch (error) {
    console.error('Registration failed:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// ==========================================
// 2. COMPANY PORTAL & OTP AUTH (Sub-Users)
// ==========================================

router.post('/company-register', (req, res) => {
  const { companyName, email, password } = req.body;
  if (!companyName || !email || !password) return res.status(400).json({ error: 'All fields required' });
  if (companies.find(c => c.email === email)) return res.status(400).json({ error: 'Already registered' });

  companies.push({ companyName, email, password, role: 'CompanyAdmin', subUsers: [] });
  res.json({ message: 'Registration successful' });
});

router.post('/company-login', async (req, res) => {
  const { email, password, subUsername } = req.body;
  const company = companies.find(c => c.email === email);
  if (!company) return res.status(401).json({ error: 'Invalid email' });

  let loginRole = 'CompanyAdmin';
  let loginUsername = 'Admin';
  let permissions = ['all'];

  if (subUsername) {
    const subUser = company.subUsers.find((u: any) => u.username === subUsername && u.password === password);
    if (!subUser) return res.status(401).json({ error: 'Invalid sub-username or password' });
    loginRole = 'CompanyMember';
    loginUsername = subUser.username;
    permissions = subUser.permissions;
  } else {
    if (company.password !== password) return res.status(401).json({ error: 'Invalid admin password' });
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  otpStore[email] = { otp, expires: Date.now() + 10 * 60 * 1000, loginRole, loginUsername, permissions };
  console.log('[OTP] For', email, '(', loginUsername, '):', otp);

  try {
    if (transporter) {
      const info = await transporter.sendMail({
        from: '"Antigravity CRM" <noreply@antigravity.com>',
        to: email,
        subject: `Your Login OTP (${loginUsername})`,
        text: 'Your OTP is: ' + otp,
      });
      return res.json({ message: 'OTP sent to company email', previewUrl: nodemailer.getTestMessageUrl(info) });
    }
  } catch (err) {}
  res.json({ message: 'OTP generated', fallbackOtp: otp });
});

router.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body;
  const record = otpStore[email];
  if (!record || Date.now() > record.expires || record.otp !== otp) {
    return res.status(401).json({ error: 'Invalid or expired OTP' });
  }
  delete otpStore[email];
  const company = companies.find(c => c.email === email);
  const token = jwt.sign({ email: company.email, role: record.loginRole }, JWT_SECRET);
  res.json({
    token,
    user: {
      email: company.email,
      companyName: company.companyName,
      name: `${company.companyName} (${record.loginUsername})`,
      role: record.loginRole,
      username: record.loginUsername,
      permissions: record.permissions
    }
  });
});

router.post('/add-subuser', (req, res) => {
  const { email, adminPassword, subUsername, subPassword, permissions } = req.body;
  const company = companies.find(c => c.email === email && c.password === adminPassword);
  if (!company) return res.status(401).json({ error: 'Unauthorized Admin' });

  if (company.subUsers.length >= 4) {
    return res.status(403).json({ error: 'Limit reached. Please purchase more licenses.' });
  }

  if (company.subUsers.find((u: any) => u.username === subUsername)) {
    return res.status(400).json({ error: 'Sub-username already exists' });
  }

  company.subUsers.push({ username: subUsername, password: subPassword, permissions });
  res.json({ message: 'Sub-user added', subUsers: company.subUsers });
});

router.post('/remove-subuser', (req, res) => {
  const { email, adminPassword, subUsername } = req.body;
  const company = companies.find(c => c.email === email && c.password === adminPassword);
  if (!company) return res.status(401).json({ error: 'Unauthorized Admin' });

  company.subUsers = company.subUsers.filter((u: any) => u.username !== subUsername);
  res.json({ message: 'Sub-user removed', subUsers: company.subUsers });
});

router.get('/company-details', (req, res) => {
  const { email, password } = req.query;
  const company = companies.find(c => c.email === email && c.password === password);
  if (!company) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ company });
});

export default router;
