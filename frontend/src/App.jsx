import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { StudioProvider } from './hooks/useStudioContext'
import StudioLayout from './layouts/StudioLayout'
import HomeDashboard from './pages/HomeDashboard'
import TextToVideoPage from './pages/TextToVideoPage'
import ImageToVideoPage from './pages/ImageToVideoPage'
import VideoEditorPage from './pages/VideoEditorPage'
import ProjectsPage from './pages/ProjectsPage'
import HistoryPage from './pages/HistoryPage'
import ModelLibraryPage from './pages/ModelLibraryPage'
import SettingsPage from './pages/SettingsPage'
import ProfilePage from './pages/ProfilePage'

export default function App() {
  return (
    <StudioProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<StudioLayout />}>
            <Route index element={<HomeDashboard />} />
            <Route path="text-to-video" element={<TextToVideoPage />} />
            <Route path="image-to-video" element={<ImageToVideoPage />} />
            <Route path="editor" element={<VideoEditorPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="models" element={<ModelLibraryPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StudioProvider>
  )
}
