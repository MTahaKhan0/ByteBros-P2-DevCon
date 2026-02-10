'use client';

import { useState } from 'react';
import { SurgeryList } from '@/features/surgeries/SurgeryList';
import { SurgeryRequestForm } from '@/features/surgeries/SurgeryRequestForm';

export default function SurgeriesPage() {
  const [showForm, setShowForm] = useState(false);

  return (
    <>
      <SurgeryList onCreateNew={() => setShowForm(true)} />
      {showForm && <SurgeryRequestForm onClose={() => setShowForm(false)} />}
    </>
  );
}
