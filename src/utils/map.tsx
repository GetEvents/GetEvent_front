"use client";

import { useEffect, useRef, useState } from "react";
import { getGoogleMapId, useGoogleMaps } from "@/hooks/useGoogleMaps";
import { useOptionalConsent } from "@/hooks/useOptionalConsent";
import { saveConsent } from "@/lib/cookie-consent";

interface EventMapProps {
  title: string;
  location: string;
}

export default function EventMap({ title, location }: EventMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  const consent = useOptionalConsent();
  const googleMapsReady = useGoogleMaps(["places", "marker"]);
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const hasMapConfig = Boolean(location && apiKey);

  useEffect(() => {
    if (!hasMapConfig || !googleMapsReady) return;

    const initMap = () => {
      try {
        if (!mapRef.current || !window.google?.maps?.Map) return;

        const map = new window.google.maps.Map(mapRef.current, {
          center: { lat: 48.8566, lng: 2.3522 },
          zoom: 13,
          mapId: getGoogleMapId(),
        });
        const geocoder = new google.maps.Geocoder();

        geocoder.geocode({ address: location }, (results, status) => {
          if (status !== "OK" || !results?.[0]) {
            setUnavailable(true);
            return;
          }

          const coordinates = results[0].geometry.location;
          const marker = new google.maps.marker.AdvancedMarkerElement({
            map,
            position: coordinates,
            title: title || "Événement",
          });
          // Texte saisi par l'organisateur : jamais inséré comme du HTML.
          const content = document.createElement("div");
          content.style.maxWidth = "220px";
          const heading = document.createElement("strong");
          heading.textContent = title || "Événement";
          const address = document.createElement("p");
          address.textContent = location;
          content.append(heading, address);
          const infoWindow = new google.maps.InfoWindow({ content });

          marker.addListener("click", () =>
            infoWindow.open({ map, anchor: marker }),
          );
          map.setCenter(coordinates);
          map.setZoom(15);
        });
      } catch {
        setUnavailable(true);
      }
    };

    initMap();
  }, [apiKey, googleMapsReady, hasMapConfig, location, title]);

  if (!hasMapConfig || unavailable || !consent) {
    return (
      <div
        style={{
          display: "grid",
          minHeight: 200,
          placeItems: "center",
          padding: 24,
          borderRadius: 10,
          background: "#f1f5f9",
          textAlign: "center",
        }}
      >
        <div>
          <p>{location}</p>
          {hasMapConfig && !unavailable && (
            <p>
              <button
                type="button"
                onClick={() => saveConsent(true)}
                style={{
                  padding: "10px 16px",
                  border: 0,
                  borderRadius: 6,
                  background: "#111113",
                  color: "#ffffff",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Accepter Google Maps et afficher la carte
              </button>
            </p>
          )}
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
            target="_blank"
            rel="noreferrer"
          >
            Ouvrir dans Google Maps
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mapRef}
      aria-label={`Carte de ${location}`}
      style={{ width: "100%", height: 200, borderRadius: 10 }}
    />
  );
}
