import { BrowserRouter, Route, Routes } from 'react-router';
import { Admin } from '@/routes/Admin';
import { Assessment } from '@/routes/Assessment';
import { Home } from '@/routes/Home';
import { Observer } from '@/routes/Observer';
import { Result } from '@/routes/Result';
import { Settings } from '@/routes/Settings';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/assessment" element={<Assessment />} />
        <Route path="/result/:id" element={<Result />} />
        <Route path="/observer" element={<Observer />} />
        <Route path="/observer/result/:id" element={<Result />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </BrowserRouter>
  );
}
