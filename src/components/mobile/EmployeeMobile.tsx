import { useState, useEffect, useRef } from 'react';
import { db } from '@/lib/firebase';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  doc, 
  serverTimestamp,
  orderBy,
  limit
} from 'firebase/firestore';
import { UserProfile } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { 
  CheckCircle2, 
  Clock, 
  MapPin, 
  LogOut, 
  ClipboardList, 
  Navigation,
  Camera,
  MessageSquare,
  Activity,
  TrendingUp,
  Plus,
  DollarSign,
  Package,
  History,
  Sun,
  Moon,
  Wifi,
  WifiOff
} from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface Task {
  id: string;
  title: string;
  description: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE';
  dueDate: any;
  notes?: string;
  photos?: string[];
}

interface Attendance {
  id: string;
  checkInTime: any;
  checkOutTime: any;
}

interface Order {
  id: string;
  clientName: string;
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  createdAt: any;
}

interface Expense {
  id: string;
  type: 'FUEL' | 'FOOD' | 'STAY' | 'OTHER';
  amount: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: any;
}

export function EmployeeMobile({ 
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
  const [activeTab, setActiveTab] = useState<'tasks' | 'route' | 'orders' | 'expenses' | 'logs'>('tasks');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [attendance, setAttendance] = useState<Attendance | null>(null);
  const [loading, setLoading] = useState(false);

  // Geofencing and Offline states
  const [geofences, setGeofences] = useState<any[]>([]);
  const [insideGeofences, setInsideGeofences] = useState<string[]>(() => {
    return JSON.parse(localStorage.getItem('fieldforce_inside_geofences') || '[]');
  });
  const [offlineQueue, setOfflineQueue] = useState<any[]>(() => {
    return JSON.parse(localStorage.getItem('fieldforce_offline_queue') || '[]');
  });
  const [isOffline, setIsOffline] = useState(false);
  const [simulatedCoords, setSimulatedCoords] = useState<{lat: number; lng: number} | null>(null);
  
  // Camera capture states
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraTaskId, setCameraTaskId] = useState<string | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState(false);

  // Logs state
  const [userGeofenceLogs, setUserGeofenceLogs] = useState<any[]>([]);

  // Task note and photo inputs
  const [taskNotes, setTaskNotes] = useState<{[key: string]: string}>({});
  const [taskPhotos, setTaskPhotos] = useState<{[key: string]: string}>({});

  const [newOrder, setNewOrder] = useState({ clientName: '', amount: '' });
  const [newExpense, setNewExpense] = useState({ type: 'FUEL', amount: '', description: '' });

  // Load geofences
  useEffect(() => {
    const unsubGf = onSnapshot(collection(db, 'geofences'), (snapshot) => {
      setGeofences(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const qLogs = query(
      collection(db, 'geofenceLogs'),
      where('userId', '==', profile.uid),
      orderBy('timestamp', 'desc'),
      limit(20)
    );
    const unsubLogs = onSnapshot(qLogs, (snapshot) => {
      setUserGeofenceLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubGf();
      unsubLogs();
    };
  }, [profile.uid]);

  // Haversine distance calculator
  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371000; // meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Check geofences for transition
  const checkGeofences = async (lat: number, lng: number) => {
    if (geofences.length === 0) return;
    const newInside: string[] = [];

    for (const gf of geofences) {
      const distance = getDistance(lat, lng, gf.lat, gf.lng);
      const isInsideNow = distance <= gf.radius;
      const wasInsideBefore = insideGeofences.includes(gf.id);

      if (isInsideNow) {
        newInside.push(gf.id);
        if (!wasInsideBefore) {
          toast.success(`Arrived at client site: ${gf.name}`, { duration: 5000 });
          try {
            await addDoc(collection(db, 'geofenceLogs'), {
              userId: profile.uid,
              userName: profile.name,
              geofenceId: gf.id,
              geofenceName: gf.name,
              eventType: 'ENTER',
              timestamp: serverTimestamp()
            });
          } catch (e) {
            console.error('Error logging geofence entry:', e);
          }
        }
      } else {
        if (wasInsideBefore) {
          toast.warning(`Left client site: ${gf.name}`, { duration: 5000 });
          try {
            await addDoc(collection(db, 'geofenceLogs'), {
              userId: profile.uid,
              userName: profile.name,
              geofenceId: gf.id,
              geofenceName: gf.name,
              eventType: 'EXIT',
              timestamp: serverTimestamp()
            });
          } catch (e) {
            console.error('Error logging geofence exit:', e);
          }
        }
      }
    }

    setInsideGeofences(newInside);
    localStorage.setItem('fieldforce_inside_geofences', JSON.stringify(newInside));
  };

  const logLocation = async (lat: number, lng: number, speed: number | null) => {
    if (!attendance || attendance.checkOutTime) return;
    try {
      await addDoc(collection(db, 'locationHistory'), {
        userId: profile.uid,
        lat,
        lng,
        timestamp: serverTimestamp(),
        speed
      });

      await updateDoc(doc(db, 'users', profile.uid), {
        lastLocation: {
          lat,
          lng,
          timestamp: new Date().toISOString()
        }
      });

      await checkGeofences(lat, lng);
    } catch (e) {
      console.error('Location logging error:', e);
    }
  };

  // Sync offline updates when network status returns online
  useEffect(() => {
    const processQueue = async () => {
      if (isOffline || offlineQueue.length === 0) return;
      const queueToProcess = [...offlineQueue];
      setOfflineQueue([]);
      localStorage.removeItem('fieldforce_offline_queue');

      toast.info(`Connection restored. Syncing ${queueToProcess.length} offline updates...`);

      for (const item of queueToProcess) {
        try {
          const { taskId, status, notes, photos } = item;
          const updateData: any = { status };
          if (notes !== undefined) updateData.notes = notes;
          if (photos !== undefined) updateData.photos = photos;

          await updateDoc(doc(db, 'tasks', taskId), updateData);
        } catch (e) {
          console.error('Offline task sync failure:', e);
        }
      }
      toast.success('Offline updates successfully synced to database!');
    };

    processQueue();
  }, [isOffline, offlineQueue]);

  useEffect(() => {
    // Listen for tasks
    const tasksQuery = query(
      collection(db, 'tasks'),
      where('assignedTo', '==', profile.uid),
      orderBy('createdAt', 'desc')
    );
    
    const unsubTasks = onSnapshot(tasksQuery, (snapshot) => {
      setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task)));
    });

    // Listen for orders
    const ordersQuery = query(
      collection(db, 'orders'),
      where('userId', '==', profile.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubOrders = onSnapshot(ordersQuery, (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
    });

    // Listen for expenses
    const expensesQuery = query(
      collection(db, 'expenses'),
      where('userId', '==', profile.uid),
      orderBy('createdAt', 'desc')
    );
    const unsubExpenses = onSnapshot(expensesQuery, (snapshot) => {
      setExpenses(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense)));
    });

    // Listen for today's attendance
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const attendanceQuery = query(
      collection(db, 'attendance'),
      where('userId', '==', profile.uid),
      where('checkInTime', '>=', today),
      limit(1)
    );

    const unsubAttendance = onSnapshot(attendanceQuery, (snapshot) => {
      if (!snapshot.empty) {
        setAttendance({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Attendance);
      } else {
        setAttendance(null);
      }
    });

    // Simulated 30-second tracking trigger
    const trackLocation = () => {
      if (attendance && !attendance.checkOutTime) {
        if (simulatedCoords) {
          logLocation(simulatedCoords.lat, simulatedCoords.lng, 0);
        } else if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition((pos) => {
            logLocation(pos.coords.latitude, pos.coords.longitude, pos.coords.speed);
          });
        }
      }
    };

    const trackingInterval = setInterval(trackLocation, 30000);

    return () => {
      unsubTasks();
      unsubOrders();
      unsubExpenses();
      unsubAttendance();
      clearInterval(trackingInterval);
    };
  }, [profile.uid, attendance?.id, simulatedCoords, geofences, insideGeofences]);

  const handleCheckIn = async () => {
    setLoading(true);
    if (simulatedCoords) {
      try {
        await addDoc(collection(db, 'attendance'), {
          userId: profile.uid,
          checkInTime: serverTimestamp(),
          checkInLat: simulatedCoords.lat,
          checkInLng: simulatedCoords.lng,
          status: 'PRESENT'
        });
        toast.success('Checked in successfully (Simulated)');
      } catch (e) {
        toast.error('Check-in failed');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!navigator.geolocation) {
      toast.error('Geolocation not supported');
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        await addDoc(collection(db, 'attendance'), {
          userId: profile.uid,
          checkInTime: serverTimestamp(),
          checkInLat: pos.coords.latitude,
          checkInLng: pos.coords.longitude,
          status: 'PRESENT'
        });
        toast.success('Checked in successfully');
      } catch (e) {
        toast.error('Check-in failed');
      } finally {
        setLoading(false);
      }
    }, () => {
      toast.error('Please enable location permissions');
      setLoading(false);
    });
  };

  const handleCheckOut = async () => {
    if (!attendance) return;
    setLoading(true);
    
    if (simulatedCoords) {
      try {
        await updateDoc(doc(db, 'attendance', attendance.id), {
          checkOutTime: serverTimestamp(),
          checkOutLat: simulatedCoords.lat,
          checkOutLng: simulatedCoords.lng
        });
        toast.success('Checked out successfully (Simulated)');
      } catch (e) {
        toast.error('Check-out failed');
      } finally {
        setLoading(false);
      }
      return;
    }

    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        await updateDoc(doc(db, 'attendance', attendance.id), {
          checkOutTime: serverTimestamp(),
          checkOutLat: pos.coords.latitude,
          checkOutLng: pos.coords.longitude
        });
        toast.success('Checked out successfully');
      } catch (e) {
        toast.error('Check-out failed');
      } finally {
        setLoading(false);
      }
    });
  };

  const updateTaskStatus = async (taskId: string, status: Task['status']) => {
    const notes = taskNotes[taskId] || '';
    const photo = taskPhotos[taskId];
    const photos = photo ? [photo] : [];

    const updateData: any = { status };
    if (status === 'DONE') {
      updateData.notes = notes;
      updateData.photos = photos.length > 0 ? photos : [`https://picsum.photos/seed/${taskId}/400/300`];
    }

    if (isOffline) {
      const newQueueItem = { 
        taskId, 
        status, 
        notes: updateData.notes, 
        photos: updateData.photos, 
        timestamp: new Date().toISOString() 
      };
      const updatedQueue = [...offlineQueue, newQueueItem];
      setOfflineQueue(updatedQueue);
      localStorage.setItem('fieldforce_offline_queue', JSON.stringify(updatedQueue));
      
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status, notes: updateData.notes, photos: updateData.photos } : t));
      toast.warning('Offline mode: Task update queued locally');
    } else {
      try {
        await updateDoc(doc(db, 'tasks', taskId), updateData);
        toast.success(`Task marked as ${status.toLowerCase().replace('_', ' ')}`);
      } catch (e) {
        toast.error('Failed to update task');
      }
    }
  };

  const handleCreateOrder = async () => {
    if (!newOrder.clientName || !newOrder.amount) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'orders'), {
        userId: profile.uid,
        clientName: newOrder.clientName,
        totalAmount: parseFloat(newOrder.amount),
        items: [{ name: 'General Order', quantity: 1, price: parseFloat(newOrder.amount) }],
        status: 'PENDING',
        createdAt: serverTimestamp()
      });
      toast.success('Order booked successfully');
      setNewOrder({ clientName: '', amount: '' });
    } catch (e) {
      toast.error('Failed to book order');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateExpense = async () => {
    if (!newExpense.amount) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'expenses'), {
        userId: profile.uid,
        type: newExpense.type,
        amount: parseFloat(newExpense.amount),
        description: newExpense.description,
        status: 'PENDING',
        createdAt: serverTimestamp()
      });
      toast.success('Expense submitted successfully');
      setNewExpense({ type: 'FUEL', amount: '', description: '' });
    } catch (e) {
      toast.error('Failed to submit expense');
    } finally {
      setLoading(false);
    }
  };

  // Camera capture triggers
  const startCamera = async (taskId: string) => {
    setCameraTaskId(taskId);
    setCapturedPhoto(null);
    setCameraError(false);
    setCameraOpen(true);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      setCameraStream(stream);
    } catch (err) {
      console.warn('Webcam getUserMedia failed:', err);
      setCameraError(true);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setCameraOpen(false);
    setCapturedPhoto(null);
  };

  return (
    <div className="max-w-md mx-auto min-h-screen flex flex-col pb-20 bg-background text-foreground">
      {/* Header */}
      <div className="bg-card border-b border-border p-6 sticky top-0 z-10 space-y-3">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center font-bold text-white text-xs">U</div>
            <div>
              <h1 className="text-sm font-bold text-foreground">Field Force by AskforWrite</h1>
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{format(new Date(), 'EEEE, MMM do')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Offline Simulation Toggle */}
            <Button 
              variant="outline" 
              onClick={() => setIsOffline(prev => !prev)}
              className={`text-[9px] font-bold px-2.5 py-1 rounded-xl h-7 flex items-center gap-1 border border-border ${
                isOffline 
                  ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' 
                  : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
              }`}
            >
              {isOffline ? <WifiOff className="w-3 h-3" /> : <Wifi className="w-3 h-3" />}
              {isOffline ? 'Offline' : 'Online'}
            </Button>

            {/* Theme switcher */}
            <Button 
              variant="outline" 
              onClick={toggleTheme}
              size="icon"
              className="text-foreground border-border bg-card p-1 rounded-xl shrink-0 h-7 w-7 flex items-center justify-center"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-indigo-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
            </Button>

            {/* Logout button */}
            <Button 
              variant="outline" 
              onClick={handleLogout}
              size="icon"
              className="text-red-500 border-border bg-card p-1 rounded-xl shrink-0 h-7 w-7 flex items-center justify-center"
              title="Log Out"
            >
              <LogOut className="w-3.5 h-3.5 text-red-500 hover:text-red-600" />
            </Button>

            <Badge className={attendance ? (attendance.checkOutTime ? 'bg-muted text-muted-foreground' : 'bg-indigo-500 text-white') : 'bg-muted text-muted-foreground'}>
              {attendance ? (attendance.checkOutTime ? 'Shift Ended' : 'On Duty') : 'Off Duty'}
            </Badge>
          </div>
        </div>

        {/* Offline Queue Badge */}
        {offlineQueue.length > 0 && (
          <div className="bg-amber-500/10 border border-amber-500/20 text-amber-500 text-[10px] font-bold p-2 rounded-xl text-center">
            {offlineQueue.length} Updates Queued Offline • Restoring online will auto-sync
          </div>
        )}

        {/* Check-in/Out Card - Bento Style */}
        <Card className="bg-card border-border shadow-2xl overflow-hidden relative">
          <div className="absolute top-0 right-0 p-4 opacity-5">
            <Navigation className="w-24 h-24 rotate-12 text-indigo-500" />
          </div>
          <CardContent className="p-6 relative">
            <div className="flex items-center gap-4 mb-6">
              <div className="bg-indigo-500/20 p-3 rounded-2xl border border-indigo-500/20">
                <Clock className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">Shift Status</p>
                <p className="text-lg font-mono font-bold text-foreground">
                  {attendance?.checkInTime 
                    ? format(attendance.checkInTime.toDate ? attendance.checkInTime.toDate() : new Date(attendance.checkInTime), 'hh:mm a') 
                    : '--:--'} 
                  {' → '} 
                  {attendance?.checkOutTime 
                    ? format(attendance.checkOutTime.toDate ? attendance.checkOutTime.toDate() : new Date(attendance.checkOutTime), 'hh:mm a') 
                    : 'Active'}
                </p>
              </div>
            </div>
            
            {!attendance ? (
              <Button 
                onClick={handleCheckIn} 
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white h-12 font-bold rounded-2xl shadow-lg shadow-indigo-600/20"
              >
                <MapPin className="mr-2 w-5 h-5" />
                START OPERATIONS
              </Button>
            ) : !attendance.checkOutTime ? (
              <Button 
                onClick={handleCheckOut} 
                disabled={loading}
                variant="destructive"
                className="w-full h-12 font-bold rounded-2xl shadow-lg shadow-red-600/20"
              >
                <LogOut className="mr-2 w-5 h-5" />
                END OPERATIONS
              </Button>
            ) : (
              <div className="text-center py-3 bg-muted/20 rounded-xl border border-border">
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Shift completed for today</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Content Section */}
      <div className="flex-1 p-4 space-y-4">
        {activeTab === 'route' && (
          <>
            <div className="flex items-center justify-between mb-2 px-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <Navigation className="w-4 h-4 text-indigo-500" />
                Live Route Tracking
              </h2>
              <Badge variant="outline" className="border-border text-emerald-400 text-[10px] animate-pulse">GPS Active</Badge>
            </div>
            <Card className="bg-card border-border h-[calc(100vh-420px)] overflow-y-auto relative p-4 space-y-4">
              {/* Coords Simulator Panel */}
              <div className="bg-muted/30 border border-border p-4 rounded-2xl space-y-3 relative z-10">
                <p className="text-xs font-bold text-foreground uppercase tracking-widest">GPS Coordinates Simulator</p>
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  Select a client site to simulate entering or leaving its geofence perimeter range.
                </p>
                <div className="flex flex-wrap gap-2">
                  {geofences.map(gf => (
                    <Button 
                      key={gf.id}
                      size="xs"
                      onClick={() => {
                        const coords = { lat: gf.lat, lng: gf.lng };
                        setSimulatedCoords(coords);
                        logLocation(gf.lat, gf.lng, 0);
                        toast.info(`Simulating near client site: ${gf.name}`);
                      }}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white text-[9px] font-bold rounded-lg px-2.5 py-1"
                    >
                      Go to {gf.name}
                    </Button>
                  ))}
                  <Button 
                    size="xs" 
                    variant="outline"
                    onClick={() => {
                      const farCoords = { lat: 0, lng: 0 };
                      setSimulatedCoords(farCoords);
                      logLocation(0, 0, 0);
                      toast.info("Simulating far away coordinates");
                    }}
                    className="border-border bg-card text-foreground text-[9px] font-bold rounded-lg px-2.5 py-1"
                  >
                    Reset Location
                  </Button>
                </div>
                {simulatedCoords && (
                  <div className="bg-background border border-border p-2 rounded-xl text-[10px] font-mono text-muted-foreground">
                    Latitude: {simulatedCoords.lat.toFixed(5)} <br/>
                    Longitude: {simulatedCoords.lng.toFixed(5)}
                  </div>
                )}
              </div>

              {/* Geofence Proximities */}
              <div className="bg-muted/10 border border-border p-4 rounded-2xl relative z-10">
                <p className="text-xs font-bold text-foreground uppercase tracking-widest mb-3">Client Site Proximity</p>
                <div className="space-y-2">
                  {geofences.map(gf => {
                    const lat = simulatedCoords?.lat ?? 12.9716;
                    const lng = simulatedCoords?.lng ?? 77.5946;
                    const distance = getDistance(lat, lng, gf.lat, gf.lng);
                    const isNear = distance <= gf.radius;

                    return (
                      <div key={gf.id} className="flex justify-between items-center p-2.5 rounded-xl bg-card border border-border text-xs">
                        <span className="font-bold text-foreground">{gf.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-muted-foreground">{distance.toFixed(0)}m away</span>
                          <Badge className={isNear ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-muted text-muted-foreground'}>
                            {isNear ? 'Inside' : 'Outside'}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                  {geofences.length === 0 && (
                    <p className="text-[10px] text-muted-foreground italic text-center py-2">No active geofences set up by admin</p>
                  )}
                </div>
              </div>
            </Card>
          </>
        )}

        {activeTab === 'tasks' && (
          <>
            <div className="flex items-center justify-between mb-2 px-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-indigo-500" />
                Active Tasks
              </h2>
              <Badge variant="outline" className="border-border text-muted-foreground text-[10px]">{tasks.length} Total</Badge>
            </div>

            <ScrollArea className="h-[calc(100vh-420px)]">
              <div className="space-y-3 pb-4">
                {tasks.length === 0 ? (
                  <div className="text-center py-12 bg-muted/20 rounded-3xl border border-dashed border-border">
                    <ClipboardList className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest">No active tasks</p>
                  </div>
                ) : (
                  tasks.map(task => (
                    <Card key={task.id} className="bg-card border-border shadow-sm overflow-hidden group">
                      <div className={`h-1 w-full ${
                        task.status === 'DONE' ? 'bg-emerald-500' : 
                        task.status === 'IN_PROGRESS' ? 'bg-indigo-500' : 'bg-slate-500'
                      }`} />
                      <CardHeader className="p-4 pb-2">
                        <div className="flex justify-between items-start">
                          <CardTitle className="text-sm font-bold text-foreground leading-tight">{task.title}</CardTitle>
                          <Badge className={`text-[9px] font-bold uppercase tracking-tighter ${
                            task.status === 'DONE' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                            task.status === 'IN_PROGRESS' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' : 
                            'bg-muted text-muted-foreground border border-border'
                          }`}>
                            {task.status.replace('_', ' ')}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="p-4 pt-0">
                        <p className="text-[11px] text-muted-foreground mb-4 line-clamp-2 leading-relaxed">{task.description}</p>
                        
                        {/* Display attached verification photo if exists */}
                        {(task.photos && task.photos.length > 0) ? (
                          <div className="flex gap-2 mb-4">
                            {task.photos.map((photo: string, i: number) => (
                              <div key={i} className="w-16 h-12 rounded-lg bg-background border border-border overflow-hidden">
                                <img src={photo} alt="Verification" className="w-full h-full object-cover" />
                              </div>
                            ))}
                          </div>
                        ) : taskPhotos[task.id] ? (
                          <div className="flex gap-2 mb-4">
                            <div className="w-16 h-12 rounded-lg bg-background border border-border overflow-hidden relative">
                              <img src={taskPhotos[task.id]} alt="Captured snippet" className="w-full h-full object-cover" />
                            </div>
                            <span className="text-[9px] text-indigo-400 font-bold self-center">Verification attached</span>
                          </div>
                        ) : null}

                        {task.status === 'IN_PROGRESS' && (
                          <div className="mb-4">
                            <Input 
                              placeholder="Add visit notes..." 
                              value={taskNotes[task.id] || ''}
                              onChange={(e) => setTaskNotes({...taskNotes, [task.id]: e.target.value})}
                              className="bg-background border-border text-[10px] h-8 rounded-lg text-foreground"
                            />
                          </div>
                        )}

                        <div className="flex gap-2">
                          {task.status === 'PENDING' && (
                            <Button 
                              onClick={() => updateTaskStatus(task.id, 'IN_PROGRESS')}
                              className="flex-1 h-9 text-[10px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl"
                            >
                              START TASK
                            </Button>
                          )}
                          {task.status === 'IN_PROGRESS' && (
                            <Button 
                              onClick={() => updateTaskStatus(task.id, 'DONE')}
                              className="flex-1 h-9 text-[10px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl"
                            >
                              <CheckCircle2 className="w-4 h-4 mr-1" />
                              COMPLETE
                            </Button>
                          )}
                          
                          {/* Photo Capture API Button */}
                          {task.status === 'IN_PROGRESS' && (
                            <Button 
                              variant="outline" 
                              size="icon" 
                              onClick={() => startCamera(task.id)}
                              className="h-9 w-9 shrink-0 rounded-xl border-border bg-background text-indigo-500"
                              title="Capture Verification Photo"
                            >
                              <Camera className="w-4 h-4" />
                            </Button>
                          )}

                          <Button variant="outline" size="icon" className="h-9 w-9 shrink-0 rounded-xl border-border bg-background text-muted-foreground">
                            <MessageSquare className="w-4 h-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </ScrollArea>
          </>
        )}

        {activeTab === 'orders' && (
          <>
            <div className="flex items-center justify-between mb-2 px-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-500" />
                Recent Orders
              </h2>
              <Dialog>
                <DialogTrigger render={<Button size="xs" className="bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white" />}>
                  <Plus className="w-3 h-3 mr-1" /> New Order
                </DialogTrigger>
                <DialogContent className="bg-card border-border text-foreground max-w-sm rounded-2xl">
                  <DialogHeader>
                    <DialogTitle>Book New Order</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Client Name</Label>
                      <Input 
                        value={newOrder.clientName} 
                        onChange={e => setNewOrder({...newOrder, clientName: e.target.value})}
                        className="bg-background border-border text-foreground"
                        placeholder="Enter client name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Total Amount</Label>
                      <Input 
                        type="number"
                        value={newOrder.amount} 
                        onChange={e => setNewOrder({...newOrder, amount: e.target.value})}
                        className="bg-background border-border text-foreground"
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleCreateOrder} disabled={loading} className="w-full bg-indigo-600 text-white rounded-xl">Book Order</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
            <ScrollArea className="h-[calc(100vh-420px)]">
              <div className="space-y-3 pb-4">
                {orders.length === 0 ? (
                  <div className="text-center py-12 bg-muted/20 rounded-3xl border border-dashed border-border">
                    <Package className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest">No orders booked</p>
                  </div>
                ) : (
                  orders.map(order => (
                    <Card key={order.id} className="bg-card border-border p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="text-sm font-bold text-foreground">{order.clientName}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {order.createdAt?.toDate 
                              ? format(order.createdAt.toDate(), 'MMM d, h:mm a') 
                              : format(new Date(order.createdAt), 'MMM d, h:mm a')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-indigo-400">₹{order.totalAmount}</p>
                          <Badge className="text-[9px] uppercase tracking-tighter bg-muted text-muted-foreground">{order.status}</Badge>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </ScrollArea>
          </>
        )}

        {activeTab === 'expenses' && (
          <>
            <div className="flex items-center justify-between mb-2 px-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-500" />
                Expense Claims
              </h2>
              <Dialog>
                <DialogTrigger render={<Button size="xs" className="bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white" />}>
                  <Plus className="w-3 h-3 mr-1" /> New Claim
                </DialogTrigger>
                <DialogContent className="bg-card border-border text-foreground max-w-sm rounded-2xl">
                  <DialogHeader>
                    <DialogTitle>Submit Expense</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>Expense Type</Label>
                      <Select onValueChange={val => setNewExpense({...newExpense, type: val as any})}>
                        <SelectTrigger className="bg-background border-border text-foreground">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent className="bg-card border-border text-foreground">
                          <SelectItem value="FUEL">Fuel</SelectItem>
                          <SelectItem value="FOOD">Food</SelectItem>
                          <SelectItem value="STAY">Stay</SelectItem>
                          <SelectItem value="OTHER">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Amount</Label>
                      <Input 
                        type="number"
                        value={newExpense.amount} 
                        onChange={e => setNewExpense({...newExpense, amount: e.target.value})}
                        className="bg-background border-border text-foreground"
                        placeholder="0.00"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Description</Label>
                      <Input 
                        value={newExpense.description} 
                        onChange={e => setNewExpense({...newExpense, description: e.target.value})}
                        className="bg-background border-border text-foreground"
                        placeholder="Optional details"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleCreateExpense} disabled={loading} className="w-full bg-indigo-600 text-white rounded-xl">Submit Claim</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
            <ScrollArea className="h-[calc(100vh-420px)]">
              <div className="space-y-3 pb-4">
                {expenses.length === 0 ? (
                  <div className="text-center py-12 bg-muted/20 rounded-3xl border border-dashed border-border">
                    <DollarSign className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest">No expenses submitted</p>
                  </div>
                ) : (
                  expenses.map(expense => (
                    <Card key={expense.id} className="bg-card border-border p-4">
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                            <TrendingUp className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-foreground">{expense.type}</p>
                            <p className="text-[10px] text-muted-foreground">
                              {expense.createdAt?.toDate 
                                ? format(expense.createdAt.toDate(), 'MMM d, h:mm a') 
                                : format(new Date(expense.createdAt), 'MMM d, h:mm a')}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-foreground">₹{expense.amount}</p>
                          <Badge className={`text-[9px] uppercase tracking-tighter ${
                            expense.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                            expense.status === 'REJECTED' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 
                            'bg-muted text-muted-foreground border border-border'
                          }`}>{expense.status}</Badge>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </ScrollArea>
          </>
        )}

        {activeTab === 'logs' && (
          <>
            <div className="flex items-center justify-between mb-2 px-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-500" />
                Operational logs
              </h2>
            </div>
            <ScrollArea className="h-[calc(100vh-420px)]">
              <div className="space-y-2 pb-4">
                {userGeofenceLogs.map((log) => (
                  <div key={log.id} className="p-3 bg-card border border-border rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-foreground">{log.geofenceName}</p>
                      <p className="text-[9px] text-muted-foreground">
                        {log.timestamp?.toDate 
                          ? format(log.timestamp.toDate(), 'MMM d, yyyy h:mm:ss a') 
                          : format(new Date(log.timestamp), 'MMM d, yyyy h:mm:ss a')}
                      </p>
                    </div>
                    <Badge className={`text-[9px] uppercase tracking-tighter ${
                      log.eventType === 'ENTER' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'
                    }`}>
                      {log.eventType === 'ENTER' ? 'Arrived' : 'Left'}
                    </Badge>
                  </div>
                ))}
                
                {/* Checkin attendance history */}
                {attendance && (
                  <div className="p-3 bg-card border border-border rounded-xl flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-foreground">Daily Operations Check-in</p>
                      <p className="text-[9px] text-muted-foreground">
                        Started: {format(attendance.checkInTime.toDate ? attendance.checkInTime.toDate() : new Date(attendance.checkInTime), 'h:mm a')}
                      </p>
                    </div>
                    <Badge className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">Checked In</Badge>
                  </div>
                )}

                {userGeofenceLogs.length === 0 && !attendance && (
                  <div className="text-center py-12 bg-muted/20 rounded-3xl border border-dashed border-border">
                    <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground text-xs font-bold uppercase tracking-widest">No activity recorded today</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </>
        )}
      </div>

      {/* Camera Capture Dialog */}
      <Dialog open={cameraOpen} onOpenChange={(open) => !open && stopCamera()}>
        <DialogContent className="max-w-sm bg-card border-border text-foreground rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold uppercase tracking-widest text-center">Capture Verification Photo</DialogTitle>
          </DialogHeader>
          
          <div className="flex flex-col items-center gap-4 py-4">
            {capturedPhoto ? (
              <div className="w-full aspect-[4/3] rounded-2xl overflow-hidden border border-border bg-black relative shadow-lg">
                <img src={capturedPhoto} alt="Captured" className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="w-full aspect-[4/3] rounded-2xl overflow-hidden border border-border bg-black relative flex items-center justify-center shadow-lg">
                {!cameraError ? (
                  <video 
                    ref={(el) => {
                      if (el && cameraStream && el.srcObject !== cameraStream) {
                        el.srcObject = cameraStream;
                        el.play().catch(e => console.error('Video play error:', e));
                      }
                    }}
                    className="w-full h-full object-cover"
                    playsInline
                    muted
                  />
                ) : (
                  <div className="text-center p-6 space-y-2">
                    <Camera className="w-8 h-8 mx-auto text-muted-foreground animate-pulse" />
                    <p className="text-xs text-muted-foreground">Camera access is blocked or unavailable.</p>
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2 w-full">
              {!capturedPhoto ? (
                <>
                  {!cameraError && (
                    <Button 
                      onClick={() => {
                        const video = document.querySelector('video');
                        if (video) {
                          const canvas = document.createElement('canvas');
                          canvas.width = video.videoWidth || 640;
                          canvas.height = video.videoHeight || 480;
                          const ctx = canvas.getContext('2d');
                          if (ctx) {
                            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                            setCapturedPhoto(canvas.toDataURL('image/jpeg'));
                            if (cameraStream) {
                              cameraStream.getTracks().forEach(track => track.stop());
                            }
                          }
                        }
                      }} 
                      className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl h-10 font-bold"
                    >
                      Capture Photo
                    </Button>
                  )}
                  <Button 
                    onClick={() => document.getElementById('file-fallback')?.click()}
                    className="flex-1 bg-slate-700 hover:bg-slate-600 text-white rounded-xl h-10 font-bold"
                  >
                    Select File
                  </Button>
                </>
              ) : (
                <>
                  <Button 
                    onClick={() => {
                      setCapturedPhoto(null);
                      if (!cameraError) {
                        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
                          .then(stream => setCameraStream(stream))
                          .catch(() => setCameraError(true));
                      }
                    }} 
                    variant="outline" 
                    className="flex-1 border-border bg-card text-foreground rounded-xl h-10 font-bold"
                  >
                    Retake
                  </Button>
                  <Button 
                    onClick={() => {
                      if (cameraTaskId && capturedPhoto) {
                        setTaskPhotos(prev => ({ ...prev, [cameraTaskId]: capturedPhoto }));
                        toast.success('Verification photo attached to task');
                        stopCamera();
                      }
                    }} 
                    className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl h-10 font-bold"
                  >
                    Use Photo
                  </Button>
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Hidden fallback file input */}
      <input 
        type="file" 
        accept="image/*" 
        id="file-fallback" 
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
              setCapturedPhoto(reader.result as string);
            };
            reader.readAsDataURL(file);
          }
        }}
        className="hidden"
      />

      {/* Bottom Nav - Bento Style */}
      <div className="fixed bottom-4 left-4 right-4 bg-card/95 backdrop-blur-xl border border-border p-2 flex justify-around items-center max-w-md mx-auto rounded-3xl shadow-2xl z-20">
        <Button 
          variant="ghost" 
          onClick={() => setActiveTab('tasks')}
          className={`flex flex-col gap-1 h-auto py-2 rounded-2xl transition-all ${activeTab === 'tasks' ? 'text-indigo-400 bg-indigo-500/10' : 'text-muted-foreground hover:bg-muted/30'}`}
        >
          <ClipboardList className="w-5 h-5" />
          <span className="text-[9px] font-bold uppercase tracking-tighter">Tasks</span>
        </Button>
        <Button 
          variant="ghost" 
          onClick={() => setActiveTab('route')}
          className={`flex flex-col gap-1 h-auto py-2 rounded-2xl transition-all ${activeTab === 'route' ? 'text-indigo-400 bg-indigo-500/10' : 'text-muted-foreground hover:bg-muted/30'}`}
        >
          <Navigation className="w-5 h-5" />
          <span className="text-[9px] font-bold uppercase tracking-tighter">Route</span>
        </Button>
        <Button 
          variant="ghost" 
          onClick={() => setActiveTab('orders')}
          className={`flex flex-col gap-1 h-auto py-2 rounded-2xl transition-all ${activeTab === 'orders' ? 'text-indigo-400 bg-indigo-500/10' : 'text-muted-foreground hover:bg-muted/30'}`}
        >
          <div className="relative">
            <Activity className="w-5 h-5" />
          </div>
          <span className="text-[9px] font-bold uppercase tracking-tighter">Orders</span>
        </Button>
        <Button 
          variant="ghost" 
          onClick={() => setActiveTab('expenses')}
          className={`flex flex-col gap-1 h-auto py-2 rounded-2xl transition-all ${activeTab === 'expenses' ? 'text-indigo-400 bg-indigo-500/10' : 'text-muted-foreground hover:bg-muted/30'}`}
        >
          <div className="relative">
            <TrendingUp className="w-5 h-5" />
          </div>
          <span className="text-[9px] font-bold uppercase tracking-tighter">Expenses</span>
        </Button>
        <Button 
          variant="ghost" 
          onClick={() => setActiveTab('logs')}
          className={`flex flex-col gap-1 h-auto py-2 rounded-2xl transition-all ${activeTab === 'logs' ? 'text-indigo-400 bg-indigo-500/10' : 'text-muted-foreground hover:bg-muted/30'}`}
        >
          <Clock className="w-5 h-5" />
          <span className="text-[9px] font-bold uppercase tracking-tighter">Logs</span>
        </Button>
      </div>
    </div>
  );
}
