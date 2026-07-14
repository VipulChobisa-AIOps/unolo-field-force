import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { 
  collection, 
  query, 
  onSnapshot, 
  addDoc, 
  serverTimestamp,
  orderBy,
  getDocs,
  where,
  limit
} from 'firebase/firestore';
import { UserProfile } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Users, 
  Map as MapIcon, 
  MapPin,
  ClipboardList, 
  TrendingUp, 
  Plus,
  Download,
  Activity,
  UserCheck,
  Navigation,
  Sun,
  Moon,
  Globe,
  Building,
  Clock,
  LogOut
} from 'lucide-react';
import { format } from 'date-fns';
import { Input } from '@/components/ui/input';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { toast } from 'sonner';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer
} from 'recharts';

export function AdminDashboard({ 
  profile, 
  theme, 
  toggleTheme,
  handleLogout
}: { 
  profile: UserProfile; 
  theme: 'light' | 'dark'; 
  toggleTheme: () => void;
  handleLogout: () => void;
}) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [geofences, setGeofences] = useState<any[]>([]);
  const [geofenceLogs, setGeofenceLogs] = useState<any[]>([]);
  
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [selectedUserRoute, setSelectedUserRoute] = useState<UserProfile | null>(null);
  const [routePoints, setRoutePoints] = useState<any[]>([]);

  // Webhook and Geofence states
  const [webhookUrl, setWebhookUrl] = useState(() => localStorage.getItem('fieldforce_webhook_url') || '');
  const [newGeofence, setNewGeofence] = useState({
    name: '',
    lat: '',
    lng: '',
    radius: '100'
  });

  // New Task State
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    assignedTo: '',
    dueDate: ''
  });

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setUsers(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
    });

    const unsubTasks = onSnapshot(query(collection(db, 'tasks'), orderBy('createdAt', 'desc')), (snapshot) => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubAttendance = onSnapshot(query(collection(db, 'attendance'), orderBy('checkInTime', 'desc')), (snapshot) => {
      setAttendance(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubOrders = onSnapshot(query(collection(db, 'orders'), orderBy('createdAt', 'desc')), (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubExpenses = onSnapshot(query(collection(db, 'expenses'), orderBy('createdAt', 'desc')), (snapshot) => {
      setExpenses(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubGeofences = onSnapshot(query(collection(db, 'geofences'), orderBy('createdAt', 'desc')), (snapshot) => {
      setGeofences(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubGeofenceLogs = onSnapshot(query(collection(db, 'geofenceLogs'), orderBy('timestamp', 'desc'), limit(40)), (snapshot) => {
      setGeofenceLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubUsers();
      unsubTasks();
      unsubAttendance();
      unsubOrders();
      unsubExpenses();
      unsubGeofences();
      unsubGeofenceLogs();
    };
  }, []);

  const fetchRouteHistory = async (user: UserProfile) => {
    setSelectedUserRoute(user);
    const q = query(
      collection(db, 'locationHistory'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(20)
    );
    const snapshot = await getDocs(q);
    setRoutePoints(snapshot.docs.map(doc => doc.data()));
  };

  const handleCreateTask = async () => {
    if (!newTask.title || !newTask.assignedTo) {
      toast.error('Please fill in required fields');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'tasks'), {
        ...newTask,
        status: 'PENDING',
        createdBy: profile.uid,
        createdAt: serverTimestamp(),
        dueDate: newTask.dueDate ? new Date(newTask.dueDate) : null
      });
      toast.success('Task assigned successfully');
      setNewTask({ title: '', description: '', assignedTo: '', dueDate: '' });
    } catch (e) {
      toast.error('Failed to create task');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGeofence = async () => {
    if (!newGeofence.name || !newGeofence.lat || !newGeofence.lng || !newGeofence.radius) {
      toast.error('Please fill in all fields');
      return;
    }

    const latVal = parseFloat(newGeofence.lat);
    const lngVal = parseFloat(newGeofence.lng);
    const radVal = parseFloat(newGeofence.radius);

    if (isNaN(latVal) || isNaN(lngVal) || isNaN(radVal)) {
      toast.error('Latitude, Longitude and Radius must be valid numbers');
      return;
    }

    setLoading(true);
    try {
      await addDoc(collection(db, 'geofences'), {
        name: newGeofence.name,
        lat: latVal,
        lng: lngVal,
        radius: radVal,
        createdBy: profile.uid,
        createdAt: serverTimestamp()
      });
      toast.success(`Geofence ${newGeofence.name} added successfully`);
      setNewGeofence({ name: '', lat: '', lng: '', radius: '100' });
    } catch (err) {
      toast.error('Failed to create geofence');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    const data = {
      users,
      tasks,
      attendance,
      orders,
      expenses,
      geofences,
      geofenceLogs,
      exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fieldforce-report-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Report exported successfully');
  };

  const handleServerSync = async () => {
    if (!webhookUrl) {
      toast.error('Please enter a valid server URL');
      return;
    }
    setSyncing(true);
    try {
      localStorage.setItem('fieldforce_webhook_url', webhookUrl);
      const payload = {
        users,
        tasks,
        attendance,
        orders,
        expenses,
        geofences,
        geofenceLogs,
        syncedAt: new Date().toISOString()
      };

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        toast.success('Operational report successfully synced to server');
      } else {
        toast.error(`Sync failed: Server returned ${response.status}`);
      }
    } catch (err: any) {
      console.error('Server sync error:', err);
      toast.error(`Network sync failed: ${err.message || err}`);
    } finally {
      setSyncing(false);
    }
  };

  // Recharts: Logged vs Expected Hours Data Calculation
  const getWeeklyHoursData = () => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const today = new Date();
    const result = [];
    const activeEmployeeCount = users.filter(u => u.role === 'EMPLOYEE').length || 1;

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      result.push({
        dateStr: d.toDateString(),
        name: days[d.getDay()],
        logged: 0,
        expected: activeEmployeeCount * 8
      });
    }

    attendance.forEach(record => {
      if (!record.checkInTime) return;
      const checkInDate = record.checkInTime.toDate ? record.checkInTime.toDate() : new Date(record.checkInTime);
      const checkOutDate = record.checkOutTime 
        ? (record.checkOutTime.toDate ? record.checkOutTime.toDate() : new Date(record.checkOutTime))
        : new Date(); // Fallback to now if shift is active

      const dateStr = checkInDate.toDateString();
      const match = result.find(item => item.dateStr === dateStr);
      if (match) {
        const hours = (checkOutDate.getTime() - checkInDate.getTime()) / (1000 * 60 * 60);
        match.logged += Math.max(0, hours);
      }
    });

    return result.map(item => ({
      name: item.name,
      'Logged Hours': parseFloat(item.logged.toFixed(1)),
      'Expected Hours': item.expected
    }));
  };

  const weeklyHoursData = getWeeklyHoursData();

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 min-h-screen">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-500 rounded-xl flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-500/20">U</div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">Field Force <span className="font-light opacity-50">Admin</span></h1>
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              Operational Intelligence
            </div>
          </div>
        </div>
        <div className="flex gap-3 items-center">
          {/* Theme Switcher */}
          <Button 
            variant="outline" 
            onClick={toggleTheme}
            size="icon"
            className="rounded-xl border-border bg-card text-foreground h-10 w-10 shrink-0"
            title="Toggle Theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-indigo-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
          </Button>

          {/* Log Out */}
          <Button 
            variant="outline" 
            onClick={handleLogout}
            size="icon"
            className="rounded-xl border-border bg-card text-foreground h-10 w-10 shrink-0"
            title="Log Out"
          >
            <LogOut className="w-4 h-4 text-red-500 hover:text-red-600" />
          </Button>

          {/* Sync to Server */}
          <Dialog>
            <DialogTrigger render={
              <Button 
                variant="outline" 
                className="rounded-xl border-border bg-card text-foreground"
              />
            }>
              <Globe className="mr-2 w-4 h-4" /> Sync
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-card border-border text-foreground">
              <DialogHeader>
                <DialogTitle>Sync Database to Server</DialogTitle>
                <CardDescription>Configure external server URL to send full operational reports.</CardDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="webhookUrl">Server API Endpoint URL</Label>
                  <Input 
                    id="webhookUrl" 
                    value={webhookUrl} 
                    onChange={e => setWebhookUrl(e.target.value)}
                    placeholder="https://yourserver.com/api/fieldforce-reports" 
                    className="bg-background border-border text-foreground"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleServerSync} disabled={syncing} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white">
                  {syncing ? 'Syncing...' : 'POST Export Sync'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Export JSON */}
          <Button 
            variant="outline" 
            onClick={handleExport}
            className="rounded-xl border-border bg-card text-foreground"
          >
            <Download className="mr-2 w-4 h-4" /> Export
          </Button>

          {/* New Task Dialog */}
          <Dialog>
            <DialogTrigger render={<Button className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20" />}>
              <Plus className="mr-2 w-4 h-4" /> New Task
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-card border-border text-foreground">
              <DialogHeader>
                <DialogTitle>Assign New Task</DialogTitle>
                <CardDescription>Create a task for a field employee</CardDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="title">Task Title</Label>
                  <Input 
                    id="title" 
                    value={newTask.title} 
                    onChange={e => setNewTask({...newTask, title: e.target.value})}
                    placeholder="e.g. Site Visit at Sector 5" 
                    className="bg-background border-border text-foreground"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="assign">Assign To</Label>
                  <Select onValueChange={val => setNewTask({...newTask, assignedTo: val})}>
                    <SelectTrigger className="bg-background border-border text-foreground">
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-border text-foreground">
                      {users.filter(u => u.role === 'EMPLOYEE').map(u => (
                        <SelectItem key={u.uid} value={u.uid}>{u.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="due">Due Date</Label>
                  <Input 
                    id="due" 
                    type="datetime-local" 
                    value={newTask.dueDate}
                    onChange={e => setNewTask({...newTask, dueDate: e.target.value})}
                    className="bg-background border-border text-foreground"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="desc">Description</Label>
                  <Input 
                    id="desc" 
                    value={newTask.description}
                    onChange={e => setNewTask({...newTask, description: e.target.value})}
                    placeholder="Additional details..." 
                    className="bg-background border-border text-foreground"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleCreateTask} disabled={loading} className="w-full bg-indigo-600 hover:bg-indigo-500 text-white">
                  Create Task
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Bento Grid wrapped in Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="bg-muted border border-border p-1 rounded-xl">
          <TabsTrigger value="overview" className="rounded-lg px-6 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Live Operations</TabsTrigger>
          <TabsTrigger value="geofences" className="rounded-lg px-6 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Geofences</TabsTrigger>
          <TabsTrigger value="financials" className="rounded-lg px-6 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Financials</TabsTrigger>
          <TabsTrigger value="features" className="rounded-lg px-6 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Unolo Features</TabsTrigger>
          <TabsTrigger value="team" className="rounded-lg px-6 data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Team Directory</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 grid-rows-none md:grid-rows-3 gap-4 h-auto md:h-[calc(100vh-220px)]">
            {/* LIVE TRACKING MAP - Span 2x2 */}
            <Card className="md:col-span-2 md:row-span-2 border-border bg-card overflow-hidden relative group">
              <CardHeader className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-card/85 to-transparent p-4">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Real-time Dispatch</CardTitle>
                  <Badge className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20">{users.filter(u => u.isActive).length} Agents Online</Badge>
                </div>
              </CardHeader>
              <CardContent className="p-0 h-full bg-background relative">
                <div className="absolute inset-0 opacity-20" style={{
                  backgroundImage: 'radial-gradient(circle at 2px 2px, var(--muted-foreground) 1px, transparent 0)',
                  backgroundSize: '24px 24px'
                }} />
                <div className="absolute inset-0 flex items-center justify-center flex-col gap-4 text-muted-foreground">
                  <MapIcon className="w-16 h-16 opacity-10" />
                  <div className="flex flex-wrap justify-center gap-3 px-8 z-10">
                    {users.filter(u => u.lastLocation).map(u => (
                      <div key={u.uid} className="bg-card backdrop-blur-sm p-2 rounded-lg border border-border flex items-center gap-2 shadow-xl">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-[10px] font-bold text-foreground">{u.name}</span>
                      </div>
                    ))}
                    {users.filter(u => u.lastLocation).length === 0 && (
                      <p className="text-xs text-muted-foreground italic">No agents currently tracking live</p>
                    )}
                  </div>
                </div>
                <div className="absolute bottom-4 left-4 right-4 bg-card/80 backdrop-blur-md border border-border p-3 rounded-xl text-[10px] text-muted-foreground font-medium z-10">
                  District Zone A: 85% Task Coverage • Google Maps SDK Active
                </div>
              </CardContent>
            </Card>

            {/* KPI STATS - 1x1 each */}
            <Card className="border-border bg-card hover:bg-muted/10 transition-colors">
              <CardContent className="p-6 flex flex-col justify-between h-full">
                <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Total Orders</CardTitle>
                <div>
                  <p className="text-4xl font-bold text-foreground mt-2">₹{orders.reduce((acc, o) => acc + o.totalAmount, 0).toLocaleString()}</p>
                  <p className="text-[10px] text-emerald-400 font-bold mt-1">{orders.length} orders booked</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border bg-card hover:bg-muted/10 transition-colors">
              <CardContent className="p-6 flex flex-col justify-between h-full">
                <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Pending Expenses</CardTitle>
                <div>
                  <p className="text-4xl font-bold text-foreground mt-2">{expenses.filter(e => e.status === 'PENDING').length}</p>
                  <p className="text-[10px] text-orange-400 font-bold mt-1">₹{expenses.filter(e => e.status === 'PENDING').reduce((acc, e) => acc + e.amount, 0).toLocaleString()} awaiting</p>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border bg-card hover:bg-muted/10 transition-colors">
              <CardContent className="p-6 flex flex-col justify-between h-full">
                <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Completed Tasks</CardTitle>
                <div>
                  <p className="text-4xl font-bold text-foreground mt-2">{tasks.filter(t => t.status === 'DONE').length}</p>
                  <p className="text-[10px] text-indigo-400 font-bold mt-1">94% success rate</p>
                </div>
              </CardContent>
            </Card>

            {/* TEAM LIST - Span 1x2 */}
            <Card className="md:row-span-2 border-border bg-card overflow-hidden flex flex-col">
              <CardHeader className="p-4 border-b border-border">
                <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Active Team</CardTitle>
              </CardHeader>
              <CardContent className="p-0 flex-1">
                <ScrollArea className="h-full">
                  <div className="p-2 space-y-1">
                    {users.map((user) => (
                      <div 
                        key={user.uid} 
                        onClick={() => fetchRouteHistory(user)}
                        className="flex items-center gap-3 p-3 rounded-xl hover:bg-muted transition-colors group cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold text-muted-foreground group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                          {user.name[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">{user.name}</p>
                          <p className="text-[10px] text-muted-foreground truncate">
                            {user.lastLocation ? `Active GPS` : 'Offline'}
                          </p>
                        </div>
                        <div className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-emerald-500' : 'bg-slate-500'}`} />
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* RECENT ACTIVITY - Span 3x1 */}
            <Card className="md:col-span-3 border-border bg-card overflow-hidden flex flex-col">
              <CardHeader className="p-4 border-b border-border flex flex-row items-center justify-between">
                <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Operational Logs</CardTitle>
                <Badge variant="outline" className="text-[10px] border-border text-muted-foreground animate-pulse">Live Stream</Badge>
              </CardHeader>
              <CardContent className="p-0 flex-1">
                <ScrollArea className="h-full">
                  <Table>
                    <TableHeader className="bg-muted/50 sticky top-0 z-10">
                      <TableRow className="border-border hover:bg-transparent">
                        <TableHead className="text-[10px] uppercase font-bold text-muted-foreground h-10">Agent</TableHead>
                        <TableHead className="text-[10px] uppercase font-bold text-muted-foreground h-10">Action</TableHead>
                        <TableHead className="text-[10px] uppercase font-bold text-muted-foreground h-10">Status</TableHead>
                        <TableHead className="text-[10px] uppercase font-bold text-muted-foreground h-10 text-right">Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {attendance.slice(0, 10).map((record, i) => {
                        const user = users.find(u => u.uid === record.userId);
                        return (
                          <TableRow key={i} className="border-border hover:bg-muted/30 transition-colors">
                            <TableCell className="py-2">
                              <span className="text-xs font-bold text-foreground">{user?.name}</span>
                            </TableCell>
                            <TableCell className="py-2">
                              <span className="text-[10px] text-muted-foreground">Check-in Event</span>
                            </TableCell>
                            <TableCell className="py-2">
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[9px] font-bold border border-emerald-500/20 uppercase">Verified</span>
                            </TableCell>
                            <TableCell className="py-2 text-right">
                              <span className="text-[10px] font-mono text-muted-foreground">
                                {record.checkInTime?.toDate 
                                  ? record.checkInTime.toDate().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
                                  : new Date(record.checkInTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {attendance.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-6 text-xs text-muted-foreground uppercase tracking-widest">No activity logs recorded today</TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* WEEKLY HOURS CHART - Spans 1x1 */}
            <Card className="border-border bg-card flex flex-col justify-between">
              <CardHeader className="p-4">
                <CardTitle className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Weekly Team Hours</CardTitle>
                <CardDescription className="text-[9px] text-muted-foreground">Logged vs Expected Hours</CardDescription>
              </CardHeader>
              <CardContent className="p-2 pt-0 flex-1 min-h-[140px] relative">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyHoursData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={8} tickLine={false} />
                    <YAxis stroke="var(--muted-foreground)" fontSize={8} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--foreground)', borderRadius: '8px', fontSize: 10 }}
                    />
                    <Bar dataKey="Logged Hours" fill="#6366f1" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="Expected Hours" fill="#94a3b8" opacity={0.3} radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* GEOFENCES TAB */}
        <TabsContent value="geofences" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Create Geofence Card */}
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-sm font-bold text-foreground uppercase tracking-widest flex items-center gap-2">
                  <Building className="w-5 h-5 text-indigo-500" />
                  Define Client Site Perimeter
                </CardTitle>
                <CardDescription>Add new geofence coordinates to track employee entry/exits</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="geo-name">Site / Client Name</Label>
                  <Input 
                    id="geo-name" 
                    value={newGeofence.name}
                    onChange={e => setNewGeofence({...newGeofence, name: e.target.value})}
                    placeholder="e.g. Acme Corp Headquarters"
                    className="bg-background border-border text-foreground"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="geo-lat">Latitude</Label>
                    <Input 
                      id="geo-lat" 
                      value={newGeofence.lat}
                      onChange={e => setNewGeofence({...newGeofence, lat: e.target.value})}
                      placeholder="e.g. 12.9716"
                      className="bg-background border-border text-foreground"
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="geo-lng">Longitude</Label>
                    <Input 
                      id="geo-lng" 
                      value={newGeofence.lng}
                      onChange={e => setNewGeofence({...newGeofence, lng: e.target.value})}
                      placeholder="e.g. 77.5946"
                      className="bg-background border-border text-foreground"
                    />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="geo-radius">Radius (meters)</Label>
                  <Input 
                    id="geo-radius" 
                    value={newGeofence.radius}
                    onChange={e => setNewGeofence({...newGeofence, radius: e.target.value})}
                    placeholder="e.g. 100"
                    type="number"
                    className="bg-background border-border text-foreground"
                  />
                </div>
                <Button 
                  onClick={handleCreateGeofence} 
                  disabled={loading}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl mt-2"
                >
                  {loading ? 'Creating...' : 'Create Geofence'}
                </Button>
              </CardContent>
            </Card>

            {/* Geofences List */}
            <Card className="border-border bg-card lg:col-span-2 flex flex-col">
              <CardHeader>
                <CardTitle className="text-sm font-bold text-foreground uppercase tracking-widest">Active Client Sites</CardTitle>
                <CardDescription>Perimeters monitored in the field force ecosystem</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-xs font-bold text-muted-foreground">Site Name</TableHead>
                      <TableHead className="text-xs font-bold text-muted-foreground">Coordinates</TableHead>
                      <TableHead className="text-xs font-bold text-muted-foreground">Radius</TableHead>
                      <TableHead className="text-xs font-bold text-muted-foreground text-right">Created At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {geofences.map((gf) => (
                      <TableRow key={gf.id} className="border-border hover:bg-muted/30 transition-colors">
                        <TableCell className="text-xs font-bold text-foreground">{gf.name}</TableCell>
                        <TableCell className="text-xs text-muted-foreground font-mono">{gf.lat.toFixed(4)}, {gf.lng.toFixed(4)}</TableCell>
                        <TableCell className="text-xs text-indigo-400 font-bold">{gf.radius}m</TableCell>
                        <TableCell className="text-xs text-muted-foreground text-right">
                          {gf.createdAt?.toDate ? format(gf.createdAt.toDate(), 'MMM d, yyyy') : 'N/A'}
                        </TableCell>
                      </TableRow>
                    ))}
                    {geofences.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-8 text-xs text-muted-foreground italic uppercase tracking-widest">No active geofences set up</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          {/* Geofence Event Logs */}
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-widest flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-500" />
                Geofence Entry/Exit Alert Stream
              </CardTitle>
              <CardDescription>Real-time location alerts generated by employee GPS movements</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-xs font-bold text-muted-foreground">Employee</TableHead>
                    <TableHead className="text-xs font-bold text-muted-foreground">Geofence Site</TableHead>
                    <TableHead className="text-xs font-bold text-muted-foreground">Event Alert</TableHead>
                    <TableHead className="text-xs font-bold text-muted-foreground text-right">Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {geofenceLogs.map((log) => (
                    <TableRow key={log.id} className="border-border hover:bg-muted/30 transition-colors">
                      <TableCell className="text-xs font-bold text-foreground">{log.userName}</TableCell>
                      <TableCell className="text-xs text-foreground flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                        {log.geofenceName}
                      </TableCell>
                      <TableCell>
                        <Badge className={`text-[9px] uppercase tracking-tighter ${
                          log.eventType === 'ENTER' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                          'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        }`}>
                          {log.eventType === 'ENTER' ? 'Arrived at Site' : 'Left Site'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground text-right font-mono">
                        {log.timestamp?.toDate ? format(log.timestamp.toDate(), 'MMM d, h:mm:ss a') : 'Just now'}
                      </TableCell>
                    </TableRow>
                  ))}
                  {geofenceLogs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center py-8 text-xs text-muted-foreground italic uppercase tracking-widest">No geofence events logged yet</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="financials" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-sm font-bold text-foreground uppercase tracking-widest">Recent Orders</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-xs font-bold text-muted-foreground">Client</TableHead>
                      <TableHead className="text-xs font-bold text-muted-foreground">Amount</TableHead>
                      <TableHead className="text-xs font-bold text-muted-foreground">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => (
                      <TableRow key={order.id} className="border-border hover:bg-muted/30 transition-colors">
                        <TableCell className="text-xs text-foreground font-bold">{order.clientName}</TableCell>
                        <TableCell className="text-xs text-indigo-400 font-bold">₹{order.totalAmount}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[9px] border-border text-muted-foreground">{order.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="text-sm font-bold text-foreground uppercase tracking-widest">Expense Claims</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border hover:bg-transparent">
                      <TableHead className="text-xs font-bold text-muted-foreground">Type</TableHead>
                      <TableHead className="text-xs font-bold text-muted-foreground">Amount</TableHead>
                      <TableHead className="text-xs font-bold text-muted-foreground">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {expenses.map((expense) => (
                      <TableRow key={expense.id} className="border-border hover:bg-muted/30 transition-colors">
                        <TableCell className="text-xs text-foreground font-bold">{expense.type}</TableCell>
                        <TableCell className="text-xs text-foreground">₹{expense.amount}</TableCell>
                        <TableCell>
                          <Badge className={`text-[9px] uppercase tracking-tighter ${
                            expense.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-400' : 
                            expense.status === 'REJECTED' ? 'bg-red-500/10 text-red-400' : 
                            'bg-muted text-muted-foreground'
                          }`}>{expense.status}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="features" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: 'Location Tracking', desc: 'Real-time GPS tracking with background capabilities and route history.', icon: MapPin },
              { title: 'Attendance', desc: 'Selfie-based attendance with geofencing and automated leave management.', icon: UserCheck },
              { title: 'Client Visits', desc: 'Digitize field sales & service operations with automated visit reporting.', icon: ClipboardList },
              { title: 'Expense Management', desc: 'Track field expenses, fuel costs, and travel reimbursements.', icon: TrendingUp },
              { title: 'Order Booking', desc: 'Real-time order booking and inventory sync for field sales teams.', icon: Activity },
              { title: 'Targets & KPIs', desc: 'Set performance targets and monitor team productivity in real-time.', icon: TrendingUp },
            ].map((feature, i) => (
              <Card key={i} className="border-border bg-card p-6 hover:bg-muted/30 transition-colors">
                <feature.icon className="w-8 h-8 text-indigo-500 mb-4" />
                <h3 className="text-sm font-bold text-foreground mb-2">{feature.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{feature.desc}</p>
              </Card>
            ))}
          </div>
          <Card className="border-border bg-indigo-600/10 p-8 text-center">
            <h2 className="text-xl font-bold text-foreground mb-2">Ready to digitize your field force?</h2>
            <p className="text-muted-foreground text-sm mb-6">Field Force Management by AskforWrite is trusted by organizations to manage their field employees efficiently.</p>
            <Button className="bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl px-8">
              Explore Enterprise Solutions
            </Button>
          </Card>
        </TabsContent>

        <TabsContent value="team">
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="text-sm font-bold text-foreground uppercase tracking-widest">Team Directory</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead className="text-xs font-bold text-muted-foreground">Employee</TableHead>
                    <TableHead className="text-xs font-bold text-muted-foreground">Role</TableHead>
                    <TableHead className="text-xs font-bold text-muted-foreground">Status</TableHead>
                    <TableHead className="text-xs font-bold text-muted-foreground text-right">Last Seen</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.uid} className="border-border hover:bg-muted/30 transition-colors">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-bold text-muted-foreground">
                            {user.name[0]}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-foreground">{user.name}</p>
                            <p className="text-[10px] text-muted-foreground">{user.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px] border-border text-muted-foreground">{user.role}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-emerald-500' : 'bg-slate-500'}`} />
                          <span className="text-[10px] text-muted-foreground">{user.isActive ? 'Active' : 'Inactive'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right text-[10px] font-mono text-muted-foreground">
                        {user.lastLocation ? new Date(user.lastLocation.timestamp).toLocaleTimeString() : 'N/A'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Route History Dialog */}
      <Dialog open={!!selectedUserRoute} onOpenChange={(open) => !open && setSelectedUserRoute(null)}>
        <DialogContent className="sm:max-w-[600px] bg-card border-border text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Navigation className="w-5 h-5 text-indigo-500" />
              Route History: {selectedUserRoute?.name}
            </DialogTitle>
            <CardDescription>Showing last 20 location points</CardDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="bg-muted/20 rounded-xl border border-border p-4 h-64 relative overflow-hidden mb-4">
              <div className="absolute inset-0 opacity-10" style={{
                backgroundImage: 'radial-gradient(circle at 2px 2px, var(--muted-foreground) 1px, transparent 0)',
                backgroundSize: '20px 20px'
              }} />
              <div className="relative h-full flex items-center justify-center">
                <div className="text-center">
                  <MapIcon className="w-12 h-12 text-muted-foreground mx-auto mb-2" />
                  <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Interactive Map View</p>
                </div>
                {/* Simulated Route Line */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  <path 
                    d="M 50 50 Q 150 100 250 50 T 450 150" 
                    fill="none" 
                    stroke="rgba(99, 102, 241, 0.3)" 
                    strokeWidth="2" 
                    strokeDasharray="4 4"
                  />
                </svg>
              </div>
            </div>
            <ScrollArea className="h-48">
              <div className="space-y-2">
                {routePoints.map((point, i) => (
                  <div key={i} className="flex items-center justify-between p-2 rounded-lg bg-background border border-border">
                    <div className="flex items-center gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                      <p className="text-[10px] font-mono text-foreground">{point.lat.toFixed(4)}, {point.lng.toFixed(4)}</p>
                    </div>
                    <p className="text-[9px] text-muted-foreground">{format(point.timestamp?.toDate() || new Date(), 'h:mm:ss a')}</p>
                  </div>
                ))}
                {routePoints.length === 0 && (
                  <p className="text-center py-8 text-xs text-muted-foreground uppercase tracking-widest">No route history found</p>
                )}
              </div>
            </ScrollArea>
          </div>
        </DialogContent>
      </Dialog>

      {/* Footer */}
      <div className="pt-8 pb-4 border-t border-border flex flex-col md:flex-row justify-between items-center gap-4">
        <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">
          © {new Date().getFullYear()} Field Force Management by AskforWrite
        </p>
        <div className="flex gap-6">
          <a href="https://ask4write.com" target="_blank" rel="noreferrer" className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold uppercase tracking-widest transition-colors">
            Official Website
          </a>
          <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest">
            v4.2.0-stable
          </span>
        </div>
      </div>
    </div>
  );
}
