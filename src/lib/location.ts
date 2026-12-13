import { useState, useCallback } from 'react'
import { supabase } from './supabase'

export type LocationState = {
  city: string
  country: string
  granted: boolean
  denied: boolean
  busy: boolean
}

const REVERSE_GEOCODE_URL = (lat: number, lon: number) =>
  `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=10&addressdetails=1`

export function useLocationService() {
  const [state, setState] = useState<LocationState>({
    city: '',
    country: '',
    granted: false,
    denied: false,
    busy: false,
  })

  const savePrivateCoordinates = async (userId: string, latitude: number, longitude: number) => {
    await supabase
      .from('profile_locations')
      .upsert({ user_id: userId, latitude, longitude, updated_at: new Date().toISOString() })
  }

  const reverseGeocode = async (latitude: number, longitude: number): Promise<{ city: string; country: string }> => {
    try {
      const response = await fetch(REVERSE_GEOCODE_URL(latitude, longitude), {
        headers: { Accept: 'application/json' },
      })
      if (!response.ok) throw new Error(`geocode failed (${response.status})`)
      const data = await response.json()
      const address = data?.address || {}
      return {
        city: address.city || address.town || address.village || address.municipality || address.county || '',
        country: address.country || '',
      }
    } catch {
      return { city: '', country: '' }
    }
  }

  const detectLocation = useCallback(async (userId: string) => {
    if (!('geolocation' in navigator)) {
      setState((s) => ({ ...s, denied: true, busy: false }))
      return { city: '', country: '', error: 'Location is not supported on this device' }
    }
    setState((s) => ({ ...s, busy: true }))
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 60000,
        })
      })
      const { latitude, longitude } = position.coords
      await savePrivateCoordinates(userId, latitude, longitude)
      const { city, country } = await reverseGeocode(latitude, longitude)
      await supabase
        .from('profiles')
        .update({ city, country, location_sharing: city || country ? 'city' : 'off' })
        .eq('id', userId)
      setState({ city, country, granted: true, denied: false, busy: false })
      return { city, country, error: city ? null : 'Could not determine your city' }
    } catch (err) {
      const denied = err instanceof GeolocationPositionError && err.code === err.PERMISSION_DENIED
      setState((s) => ({ ...s, busy: false, denied }))
      return { city: '', country: '', error: denied ? 'Location permission was denied' : 'Could not get your location' }
    }
  }, [])

  const setManualLocation = useCallback(async (userId: string, city: string, country: string) => {
    await supabase
      .from('profiles')
      .update({ city, country, location_sharing: city || country ? 'city' : 'off' })
      .eq('id', userId)
    setState((s) => ({ ...s, city, country, busy: false }))
  }, [])

  const setLocationSharing = useCallback(async (userId: string, sharing: 'off' | 'city') => {
    await supabase.from('profiles').update({ location_sharing: sharing }).eq('id', userId)
    setState((s) => ({ ...s }))
  }, [])

  return { ...state, detectLocation, setManualLocation, setLocationSharing }
}
