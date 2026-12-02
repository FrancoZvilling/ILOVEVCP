import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { Layers, Plus, Minus, Loader2 } from 'lucide-react';
import {
  getLatitudDarkGoldStyle,
  getLatitudSatelliteStyle
} from '../../utils/latitudMapStyle';

function escapeHtml(raw = '') {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createDraggableGoldPinElement(label = 'Tu Comercio') {
  const safeLabel = escapeHtml(label || 'Tu Comercio');
  const shortLabel =
    safeLabel.length > 22 ? `${safeLabel.slice(0, 21)}…` : safeLabel;

  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'display:flex; flex-direction:column; align-items:center; cursor:grab; user-select:none;';
  wrapper.innerHTML = `
    <div style="position:relative; width:38px; height:44px; background:linear-gradient(180deg, #F5D77F 0%, #D4AF37 55%, #AA7C26 100%); border-radius:999px 999px 4px 4px; padding:3px; display:flex; flex-direction:column; align-items:center; box-shadow:0 0 22px rgba(245,215,127,0.85);">
      <div style="width:30px; height:30px; border-radius:999px; background:linear-gradient(135deg, #FFF5DA 0%, #E5C07B 100%); display:flex; align-items:center; justify-content:center; margin-top:1px;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0B0B0E" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2v0a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12v0a2 2 0 0 1-2-2V7"/></svg>
      </div>
      <div style="position:absolute; bottom:-8px; left:50%; transform:translateX(-50%); width:0; height:0; border-left:8px solid transparent; border-right:8px solid transparent; border-top:9px solid #AA7C26;"></div>
    </div>
    <div data-pin-label="1" style="margin-top:9px; padding:3px 9px; border-radius:999px; background:rgba(11,11,14,0.94); border:1px solid #F5D77F; color:#FFF5DA; font-size:10px; font-weight:700; white-space:nowrap; box-shadow:0 4px 12px rgba(0,0,0,0.8);">
      ${shortLabel}
    </div>
  `;
  return wrapper;
}

/**
 * Selector de ubicación vectorial 100% gratuito con MapLibre GL + OpenFreeMap
 * en estética oficial Dark Luxury & Gold de LATITUD + capa Satélite.
 */
export default function LeafletLocationPicker({
  coords = { lat: -31.4241, lng: -64.4978 },
  label = 'Tu Comercio',
  isSynced = false,
  onSelectCoords
}) {
  const [mapLayer, setMapLayer] = useState('dark-gold'); // 'dark-gold' | 'satellite'
  const [isMapLoading, setIsMapLoading] = useState(true);
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onSelectRef = useRef(onSelectCoords);

  useEffect(() => {
    onSelectRef.current = onSelectCoords;
  }, [onSelectCoords]);

  // 1. Inicializar mapa vectorial MapLibre GL (una sola vez)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    let isCancelled = false;
    setIsMapLoading(true);

    const initialLat = Number(coords?.lat ?? -31.4241);
    const initialLng = Number(coords?.lng ?? -64.4978);

    getLatitudDarkGoldStyle().then((style) => {
      if (isCancelled || !containerRef.current) return;

      const map = new maplibregl.Map({
        container: containerRef.current,
        style,
        center: [initialLng, initialLat],
        zoom: 14.5,
        attributionControl: false
      });

      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');

      map.on('load', () => setIsMapLoading(false));
      map.on('idle', () => setIsMapLoading(false));

      const pinEl = createDraggableGoldPinElement(label);
      const marker = new maplibregl.Marker({
        element: pinEl,
        anchor: 'bottom',
        draggable: true
      })
        .setLngLat([initialLng, initialLat])
        .addTo(map);

      marker.on('dragend', () => {
        const lngLat = marker.getLngLat();
        if (onSelectRef.current) {
          onSelectRef.current({
            lat: Number(lngLat.lat.toFixed(5)),
            lng: Number(lngLat.lng.toFixed(5))
          });
        }
      });

      map.on('click', (e) => {
        const { lat, lng } = e.lngLat;
        marker.setLngLat([lng, lat]);
        if (onSelectRef.current) {
          onSelectRef.current({
            lat: Number(lat.toFixed(5)),
            lng: Number(lng.toFixed(5))
          });
        }
      });

      mapRef.current = map;
      markerRef.current = marker;

      setTimeout(() => map.resize(), 180);
    });

    return () => {
      isCancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // 2. Alternar capa vectorial Dark Luxury & Gold ↔ Satélite real
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    let cancelled = false;
    setIsMapLoading(true);
    const applyStyle = async () => {
      const nextStyle =
        mapLayer === 'satellite'
          ? getLatitudSatelliteStyle()
          : await getLatitudDarkGoldStyle();
      if (!cancelled && mapRef.current) {
        mapRef.current.setStyle(nextStyle);
      } else if (!cancelled) {
        setIsMapLoading(false);
      }
    };
    applyStyle();

    return () => {
      cancelled = true;
    };
  }, [mapLayer]);

  // 3. Sincronizar pin y cámara cuando cambian coords externamente (GPS / Dirección / Link)
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const lat = Number(coords?.lat);
    const lng = Number(coords?.lng);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    const current = marker.getLngLat();
    const movedEnough =
      Math.abs(current.lat - lat) > 0.00001 ||
      Math.abs(current.lng - lng) > 0.00001;

    if (movedEnough) {
      marker.setLngLat([lng, lat]);
      map.flyTo({
        center: [lng, lat],
        zoom: Math.max(map.getZoom(), 15.5),
        duration: 650
      });
    }
  }, [coords?.lat, coords?.lng]);

  // 4. Actualizar etiqueta del pin si cambia el nombre del comercio
  useEffect(() => {
    const el = markerRef.current?.getElement();
    const labelNode = el?.querySelector('[data-pin-label="1"]');
    if (labelNode) {
      const text = String(label || 'Tu Comercio');
      labelNode.textContent = text.length > 22 ? `${text.slice(0, 21)}…` : text;
    }
  }, [label]);

  return (
    <div className="space-y-1.5 pt-1">
      <div className="relative w-full h-60 rounded-2xl overflow-hidden border border-gold-border/60 shadow-inner bg-[#0B0B0E]">
        <div
          ref={containerRef}
          className="w-full h-full latitud-vector-map"
        />

        {/* Mini pestaña flotante de carga mientras se renderiza el mapa */}
        {isMapLoading && (
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-fadeIn">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B0B0E]/92 backdrop-blur-md border border-[#D4AF37]/50 shadow-lg">
              <Loader2 className="w-3 h-3 text-[#F5D77F] animate-spin shrink-0" />
              <span className="text-[10px] font-semibold text-[#FAF6EE] whitespace-nowrap">
                Cargando mapa...
              </span>
            </div>
          </div>
        )}

        {/* Botones Zoom +/- en la esquina superior izquierda */}
        <div className="absolute top-2.5 left-2.5 z-20 flex flex-col rounded-xl bg-[#0B0B0E]/90 backdrop-blur-md border border-gold-border/50 shadow-lg overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            title="Acercar"
            className="w-8 h-8 flex items-center justify-center text-[#F5D77F] hover:bg-white/10 cursor-pointer border-b border-white/10"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            title="Alejar"
            className="w-8 h-8 flex items-center justify-center text-[#F5D77F] hover:bg-white/10 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
        </div>

        {/* Botón flotante para alternar Dark Gold / Satélite */}
        <button
          type="button"
          onClick={() =>
            setMapLayer((prev) =>
              prev === 'dark-gold' ? 'satellite' : 'dark-gold'
            )
          }
          className="absolute top-2.5 right-2.5 z-20 px-2.5 py-1.5 rounded-xl bg-[#0B0B0E]/90 backdrop-blur-md border border-gold-border/50 text-[10px] font-bold text-[#F5D77F] flex items-center gap-1 shadow-lg hover:border-[#D4AF37] cursor-pointer"
          title="Cambiar entre mapa oscuro dorado y vista satelital"
        >
          <Layers className="w-3 h-3" />
          <span>{mapLayer === 'satellite' ? 'Mapa Oscuro' : 'Satélite'}</span>
        </button>

        {/* Barra inferior flotante con coordenadas exactas */}
        <div className="absolute bottom-2 inset-x-2 z-20 px-3 py-1.5 rounded-xl bg-[#0B0B0E]/90 backdrop-blur-md border border-white/10 flex items-center justify-between text-[10px] pointer-events-none">
          <span className="text-gray-300 font-mono">
            {Number(coords.lat).toFixed(5)}, {Number(coords.lng).toFixed(5)}
          </span>
          <span
            className={`font-semibold ${
              isSynced ? 'text-emerald-400' : 'text-[#E5C07B]'
            }`}
          >
            {isSynced ? '✓ Pin exacto fijado' : 'Tocá o arrastrá el pin'}
          </span>
        </div>
      </div>
      <p className="text-[10px] text-gray-400 text-center">
        Podés hacer zoom, tocar la esquina exacta o arrastrar el pin dorado.
      </p>
    </div>
  );
}
