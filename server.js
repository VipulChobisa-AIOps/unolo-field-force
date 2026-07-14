import express from 'express';
import cors from 'cors';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' })); // Allow large data payloads

const { Pool } = pg;

// Connection Pool Configuration
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/fieldforce_db'
});

// Sync endpoint to ingest full report payload
app.post('/api/fieldforce-reports', async (req, res) => {
  const { users, tasks, attendance, orders, expenses, geofenceLogs, syncedAt } = req.body;

  if (!users || !tasks || !attendance) {
    return res.status(400).json({ 
      success: false, 
      error: 'Invalid report format. Missing users, tasks, or attendance logs.' 
    });
  }

  const dbClient = await pool.connect();
  try {
    await dbClient.query('BEGIN');

    // 1. Ingest Users
    for (const u of users) {
      await dbClient.query(`
        INSERT INTO users (id, name, email, role, is_active, last_seen)
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (id) DO UPDATE 
        SET name = EXCLUDED.name, email = EXCLUDED.email, role = EXCLUDED.role, 
            is_active = EXCLUDED.is_active, last_seen = EXCLUDED.last_seen
      `, [
        u.uid, 
        u.name, 
        u.email, 
        u.role, 
        u.isActive, 
        u.lastLocation?.timestamp ? new Date(u.lastLocation.timestamp) : null
      ]);
    }

    // 2. Ingest Attendance
    for (const att of attendance) {
      const checkInDate = att.checkInTime?.toDate 
        ? att.checkInTime.toDate() 
        : (att.checkInTime ? new Date(att.checkInTime) : new Date());

      const checkOutDate = att.checkOutTime 
        ? (att.checkOutTime.toDate ? att.checkOutTime.toDate() : new Date(att.checkOutTime)) 
        : null;

      await dbClient.query(`
        INSERT INTO attendance (id, user_id, check_in, check_out, status)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (id) DO UPDATE 
        SET check_out = EXCLUDED.check_out, status = EXCLUDED.status
      `, [
        att.id, 
        att.userId, 
        checkInDate, 
        checkOutDate, 
        att.status || 'PRESENT'
      ]);
    }

    // 3. Ingest Tasks
    for (const t of tasks) {
      const dueDate = t.dueDate ? new Date(t.dueDate) : null;
      await dbClient.query(`
        INSERT INTO tasks (id, title, description, assigned_to, status, notes, photo_url, due_date)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (id) DO UPDATE 
        SET status = EXCLUDED.status, notes = EXCLUDED.notes, photo_url = EXCLUDED.photo_url, due_date = EXCLUDED.due_date
      `, [
        t.id, 
        t.title, 
        t.description || null, 
        t.assignedTo, 
        t.status, 
        t.notes || null, 
        t.photos?.[0] || null,
        dueDate
      ]);
    }

    // 4. Ingest Orders
    if (orders && Array.isArray(orders)) {
      for (const o of orders) {
        const orderDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt || Date.now());
        await dbClient.query(`
          INSERT INTO orders (id, user_id, client_name, total_amount, status, created_at)
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT (id) DO UPDATE 
          SET status = EXCLUDED.status, total_amount = EXCLUDED.total_amount
        `, [
          o.id,
          o.userId || null,
          o.clientName,
          o.totalAmount,
          o.status || 'PENDING',
          orderDate
        ]);
      }
    }

    // 5. Ingest Expenses
    if (expenses && Array.isArray(expenses)) {
      for (const ex of expenses) {
        const expenseDate = ex.createdAt?.toDate ? ex.createdAt.toDate() : new Date(ex.createdAt || Date.now());
        await dbClient.query(`
          INSERT INTO expenses (id, user_id, type, amount, description, status, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (id) DO UPDATE 
          SET status = EXCLUDED.status, amount = EXCLUDED.amount
        `, [
          ex.id,
          ex.userId || null,
          ex.type,
          ex.amount,
          ex.description || null,
          ex.status || 'PENDING',
          expenseDate
        ]);
      }
    }

    // 6. Ingest Geofence Logs
    if (geofenceLogs && Array.isArray(geofenceLogs)) {
      for (const log of geofenceLogs) {
        const logDate = log.timestamp?.toDate ? log.timestamp.toDate() : new Date(log.timestamp || Date.now());
        await dbClient.query(`
          INSERT INTO geofence_logs (id, user_id, user_name, geofence_id, geofence_name, event_type, log_time)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (id) DO NOTHING
        `, [
          log.id, 
          log.userId, 
          log.userName, 
          log.geofenceId, 
          log.geofenceName, 
          log.eventType, 
          logDate
        ]);
      }
    }

    await dbClient.query('COMMIT');
    console.log(`[SYNC SUCCESS] Database reports updated at: ${syncedAt}`);
    res.status(200).json({ success: true, message: 'Database updated successfully.' });
  } catch (error) {
    await dbClient.query('ROLLBACK');
    console.error('[SYNC FAILURE] SQL error:', error);
    res.status(500).json({ success: false, error: error.message || error });
  } finally {
    dbClient.release();
  }
});

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'UP', database: 'CONNECTED' });
  } catch (err) {
    res.status(500).json({ status: 'DOWN', database: 'DISCONNECTED', error: err.message });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[SERVER START] Field Force Management by AskforWrite — API listening on port ${PORT}`);
});
