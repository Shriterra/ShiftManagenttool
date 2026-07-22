import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { Home } from './pages/Home';
import { Employees } from './pages/Employees';
import { Shifts } from './pages/Shifts';
import { Leaves } from './pages/Leaves';
import { Dashboard } from './pages/Dashboard';
import { Security } from './pages/Security';
import { Accelerator } from './pages/Accelerator';

function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/employees" element={<Employees />} />
          <Route path="/shifts" element={<Shifts />} />
          <Route path="/leaves" element={<Leaves />} />
          <Route path="/security" element={<Security />} />
          <Route path="/accelerator" element={<Accelerator />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export default App;

// Made with Bob
