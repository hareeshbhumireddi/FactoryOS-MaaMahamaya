import React from 'react';
import Sidebar from '@/components/sidebar';
import Header from '@/components/header';
import AIAssistant from '@/components/ai-assistant';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--background)' }}>
      {/* Navigation Sidebar */}
      <Sidebar />

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0 overflow-x-hidden">
        {/* Upper Header bar */}
        <Header />

        {/* Scrollable View Area */}
        <main
          className="flex-1 overflow-y-auto overflow-x-hidden animate-fade-in"
          style={{
            paddingTop: '5rem',
            paddingLeft: '1.25rem',
            paddingRight: '1.25rem',
            paddingBottom: '2.5rem',
          }}
        >
          {children}
        </main>
      </div>

      {/* Floating AI Co-Pilot Assistant */}
      <AIAssistant />
    </div>
  );
}
