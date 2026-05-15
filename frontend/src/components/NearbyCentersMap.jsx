import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import marker2x from 'leaflet/dist/images/marker-icon-2x.png'
import marker1x from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

const defaultIcon = L.icon({
  iconRetinaUrl: marker2x,
  iconUrl: marker1x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})

L.Marker.prototype.options.icon = defaultIcon

const NearbyCentersMap = ({ centers = [], userLocation }) => {
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const markersRef = useRef([])

  useEffect(() => {
    if (!mapContainerRef.current) {
      return undefined
    }

    if (!mapRef.current) {
      const fallback = userLocation || (centers[0] ? [centers[0].latitude, centers[0].longitude] : [20.5937, 78.9629])
      mapRef.current = L.map(mapContainerRef.current, { scrollWheelZoom: false }).setView(fallback, 10)
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapRef.current)
    }

    markersRef.current.forEach((marker) => marker.remove())
    markersRef.current = []

    if (userLocation) {
      const userMarker = L.marker(userLocation)
        .addTo(mapRef.current)
        .bindPopup('Your location')
      markersRef.current.push(userMarker)
    }

    centers.forEach((center) => {
      const marker = L.marker([center.latitude, center.longitude])
        .addTo(mapRef.current)
        .bindPopup(
          `<strong>${center.name}</strong><br/>${center.type}<br/>${center.address || ''}`,
        )
      markersRef.current.push(marker)
    })

    if (userLocation && centers.length) {
      const group = L.latLngBounds([userLocation, ...centers.map((center) => [center.latitude, center.longitude])])
      mapRef.current.fitBounds(group.pad(0.15))
    } else if (centers.length) {
      mapRef.current.setView([centers[0].latitude, centers[0].longitude], 11)
    }

    return undefined
  }, [centers, userLocation])

  return <div ref={mapContainerRef} className="h-[360px] w-full rounded-[1.5rem] border border-slate-200 shadow-sm" />
}

export default NearbyCentersMap

