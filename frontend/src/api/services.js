import api from './axios'

export const authApi = {
  login: (credentials) => api.post('/auth/login/', credentials),
  register: (userData) => api.post('/auth/register/', userData),
  logout: (refreshToken) => api.post('/auth/logout/', { refresh: refreshToken }),
  getProfile: () => api.get('/auth/profile/'),
  updateProfile: (data) => api.patch('/auth/profile/', data),
  changePassword: (data) => api.put('/auth/change-password/', data),
}

export const exercisesApi = {
  getAll: (params) => api.get('/routines/exercises/', { params }),
  getById: (id) => api.get(`/routines/exercises/${id}/`),
  create: (data) => api.post('/routines/exercises/', data),
  update: (id, data) => api.put(`/routines/exercises/${id}/`, data),
  delete: (id) => api.delete(`/routines/exercises/${id}/`),
}

export const routinesApi = {
  getAll: (params) => api.get('/routines/routines/', { params }),
  getById: (id) => api.get(`/routines/routines/${id}/`),
  create: (data) => api.post('/routines/routines/', data),
  update: (id, data) => api.put(`/routines/routines/${id}/`, data),
  delete: (id) => api.delete(`/routines/routines/${id}/`),
  getPublic: (params) => api.get('/routines/routines/public/', { params }),
  addExercise: (routineId, data) => api.post(`/routines/routines/${routineId}/exercises/`, data),
  removeExercise: (routineId, exerciseId) => api.delete(`/routines/routines/${routineId}/exercises/${exerciseId}/`),
}

export const workoutsApi = {
  getAll: (params) => api.get('/workouts/logs/', { params }),
  getById: (id) => api.get(`/workouts/logs/${id}/`),
  create: (data) => api.post('/workouts/logs/', data),
  update: (id, data) => api.put(`/workouts/logs/${id}/`, data),
  delete: (id) => api.delete(`/workouts/logs/${id}/`),
  getStats: (params) => api.get('/workouts/logs/stats/', { params }),
  getCalendar: (params) => api.get('/workouts/logs/calendar/', { params }),
}

export const progressApi = {
  getAll: (params) => api.get('/progress/', { params }),
  getById: (id) => api.get(`/progress/${id}/`),
  create: (data) => api.post('/progress/', data),
  update: (id, data) => api.put(`/progress/${id}/`, data),
  delete: (id) => api.delete(`/progress/${id}/`),
  getStats: (params) => api.get('/progress/stats/', { params }),
  getChartData: (exerciseId) => api.get('/progress/chart_data/', { params: { exercise_id: exerciseId } }),
}
