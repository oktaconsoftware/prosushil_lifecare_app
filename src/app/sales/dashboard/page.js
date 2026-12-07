
'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Geolocation } from '@capacitor/geolocation';

// Import Components
import { TopHeader, Sidebar, BottomNav } from '../../components/sales/Navigation';
import TerritoryTab from '../../components/sales/TerritoryTab';
import AddShopTab from '../../components/sales/AddShop'; 
import DealsTab from '../../components/sales/DealsTab';

export default function SalesDashboard() {
  const router = useRouter();

  // App Navigation State
  const [mobileNav, setMobileNav] = useState('route'); 
  const [currentGps, setCurrentGps] = useState(null);
  
  // Route State
  const [targets, setTargets] = useState([]);
  const [masterTerritories, setMasterTerritories] = useState([]); 
  const [isLoadingRoute, setIsLoadingRoute] = useState(true);

  // Derived Stats for UI
  const totalCollection = targets.reduce((sum, t) => sum + (Number(t.Collection) || 0), 0);
  const totalPipeline = targets.reduce((sum, t) => sum + (Number(t.orderAmount) || 0), 0);
  const completedCount = targets.filter(t => t.status === 'COMPLETED').length;
  const completedDeals = targets.filter(t => t.status === 'COMPLETED').reverse();
  
  // 1. Start Background GPS Tracking
  useEffect(() => {
    let watchId;
    const startTracking = async () => {
      try {
        await Geolocation.requestPermissions();
        watchId = await Geolocation.watchPosition({ enableHighAccuracy: true }, (pos) => {
          if (pos) setCurrentGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        });
      } catch (err) { 
        console.warn("GPS tracking not available on desktop or permission denied."); 
      }
    };
    startTracking();
    return () => { if (watchId) Geolocation.clearWatch({ id: watchId }); };
  }, []);

  // 2. Fetch Territories & Agent's Route
  const fetchInitialData = useCallback(async () => {
    setIsLoadingRoute(true);
    try {
      const agentId = localStorage.getItem('employeeId') || 'PL-1043'; 
      const routeRes = await fetch(`/api/sales/visits?agentId=${agentId}&_t=${Date.now()}`, { cache: 'no-store' });
      const routeData = await routeRes.json();
      
      // Extract BOTH arrays from the API format
      if (routeData && routeData.targets) {
        setTargets(routeData.targets);
        setMasterTerritories(routeData.masterAreas || []); 
      } else if (Array.isArray(routeData)) {
        setTargets(routeData); // Fallback
      }

    } catch (err) { 
      console.error("Failed to load initial dashboard data:", err); 
    } finally { 
      setIsLoadingRoute(false); 
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

// 🚨 1. THE NUCLEAR LOGOUT FUNCTION (Keep this exactly the same)
const handleLogout = async () => {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
  } catch (error) {
    console.error('Logout failed:', error);
  } finally {
    localStorage.clear();
    sessionStorage.clear();
    window.location.replace('/');
  }
};

  // 🚨 2. STRICT 8-HOUR SHIFT TIMER


  return (
    <div className="flex h-[100dvh] w-full top-0 overflow-hidden font-sans" style={{ background: '#f1f5f9' }}>
      
      <Sidebar mobileNav={mobileNav} setMobileNav={setMobileNav} handleLogout={handleLogout} />

      <main className="flex-1 flex flex-col h-[100dvh] overflow-hidden relative w-full">
        
        <TopHeader mobileNav={mobileNav} handleLogout={handleLogout} />

        {/* ── 1. ROUTE / TERRITORY TAB (Now handles the Fast Check-In Form) ── */}
        {mobileNav === 'route' && (
          <TerritoryTab 
            targets={targets} 
            masterTerritories={masterTerritories} 
            isLoadingRoute={isLoadingRoute} 
            totalCollection={totalCollection}
            onRefreshData={fetchInitialData} // 👈 Tells TerritoryTab to refresh this dashboard when done!
          />
        )}

        {/* ── 2. ADD SHOP TAB ── */}
        {mobileNav === 'add-shop' && (
          <AddShopTab 
            targets={targets} 
            onSuccess={fetchInitialData} 
            setMobileNav={setMobileNav}  
          />
        )}
        {mobileNav === 'deals' && (
    
          <DealsTab targets={targets} />
        )}

        <BottomNav mobileNav={mobileNav} setMobileNav={setMobileNav} />

      </main>
    </div>
  );
}