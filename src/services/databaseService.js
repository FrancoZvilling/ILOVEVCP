import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

/**
 * Mapeadores de filas SQL (snake_case) al modelo React del Frontend (camelCase)
 */
function mapLocalityRow(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    subtitulo: row.subtitulo || row.provincia || 'Argentina',
    provincia: row.provincia || 'Argentina',
    distanciaKm: Number(row.distancia_km ?? 0),
    latCentro: Number(row.lat_centro ?? -31.4241),
    lngCentro: Number(row.lng_centro ?? -64.4978),
    radioKm: Number(row.radio_km ?? 15),
    activa: row.activa !== false
  };
}

function mapCategoryRow(row) {
  return {
    id: row.id === 'nocturna' ? 'nocturno' : row.id,
    nombre: row.nombre,
    beneficioMax: row.beneficio_max || '',
    icono: row.icono || 'Tag',
    palabrasClave: Array.isArray(row.palabras_clave) ? row.palabras_clave : []
  };
}

function mapBusinessRow(row, mainPromo = null) {
  const hasSuggestedLoc = Boolean(row.propuesta_nueva_localidad);
  const hasSuggestedCat = Boolean(row.propuesta_nuevo_rubro);

  return {
    id: row.id,
    ownerId: row.owner_id || null,
    localidadId: row.localidad_id || 'carlos-paz',
    localidadNombre: hasSuggestedLoc
      ? `${row.propuesta_nueva_localidad?.nombre || ''}, ${row.propuesta_nueva_localidad?.provincia || ''}`
      : row.localidad_id,
    isNewLocalitySuggested: hasSuggestedLoc,
    suggestedLocalityData: row.propuesta_nueva_localidad || null,
    categoriaId: row.categoria_id === 'nocturna' ? 'nocturno' : row.categoria_id || 'gastronomia',
    categoriaNombre: hasSuggestedCat ? row.propuesta_nuevo_rubro : row.categoria_id,
    isNewCategorySuggested: hasSuggestedCat,
    nombre: row.nombre,
    eslogan: row.eslogan || 'Comercio Adherido',
    descripcion: row.descripcion || '',
    esPremium: Boolean(row.es_destacado), // "★ Comercio Destacado"
    estado: row.estado || 'aprobado',
    motivoRechazo: row.motivo_rechazo || '',
    rating: Number(row.rating_promedio ?? 5.0),
    reviewsCount: Number(row.total_resenas ?? 0),
    vistasPerfil: Number(row.vistas_perfil ?? 0),
    clicsRutaMapa: Number(row.clics_ruta_mapa ?? 0),
    clicsWhatsapp: Number(row.clics_whatsapp ?? 0),
    guardadosCount: Number(row.guardados_count ?? 0),
    direccion: row.direccion || '',
    horario: row.horario || 'Consultar horarios',
    distancia: row.distancia_texto || `${row.distancia_km ?? 0.5} km`,
    distanciaKm: Number(row.distancia_km ?? 0.5),
    whatsapp: row.whatsapp_publico || '',
    mapsLink: row.maps_link || '',
    coordenadas: {
      lat: Number(row.lat ?? -31.4225),
      lng: Number(row.lng ?? -64.4990)
    },
    fotos: Array.isArray(row.fotos_webp) && row.fotos_webp.length > 0
      ? row.fotos_webp
      : ['https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80'],
    promocionPrincipal: mainPromo
      ? {
          titulo: mainPromo.titulo,
          validez: mainPromo.validez,
          condicion: mainPromo.condiciones,
          descuento: mainPromo.descuento,
          codigo: mainPromo.codigo
        }
      : null,
    fechaSolicitud: row.created_at
      ? new Date(row.created_at).toLocaleDateString('es-AR')
      : 'Reciente'
  };
}

function mapPromotionRow(
  row,
  comercioNombre = '',
  redemptionsForPromo = [],
  isSaved = false,
  currentUserId = null
) {
  const mappedHistory = redemptionsForPromo
    .map((canje) => ({
      id: canje.id,
      turistaId: canje.turista_id || null,
      fechaCanjeIso: canje.fecha_canje || null,
      fecha: canje.fecha_canje
        ? new Date(canje.fecha_canje).toLocaleString('es-AR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          }) + ' hs'
        : 'Reciente',
      comercio: comercioNombre || 'Comercio',
      turista: canje.turista_alias || 'Turista Verificado',
      descuento: canje.descuento_aplicado || row.descuento
    }))
    .sort((a, b) => {
      const timeA = a.fechaCanjeIso ? new Date(a.fechaCanjeIso).getTime() : 0;
      const timeB = b.fechaCanjeIso ? new Date(b.fechaCanjeIso).getTime() : 0;
      return timeB - timeA;
    });

  const misCanjes = currentUserId
    ? mappedHistory.filter((h) => h.turistaId === currentUserId)
    : [];

  return {
    id: row.id,
    localidadId: row.localidad_id || 'carlos-paz',
    comercioId: row.comercio_id,
    comercioNombre: comercioNombre || 'Comercio Adherido',
    categoria: row.categoria_label || 'Gastronomía',
    titulo: row.titulo,
    descuento: row.descuento,
    codigo: row.codigo,
    imagen:
      row.imagen_webp ||
      'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80',
    validez: row.validez || 'Válido todos los días',
    condiciones: row.condiciones || 'Presentando el QR en mostrador.',
    activa: row.activa !== false,
    guardado: isSaved,
    // Contador global de toda la ciudad (usado en Métricas de Comercio y Admin)
    vecesUsado: Number(row.veces_usado ?? 0),
    vecesUsadoGlobal: Number(row.veces_usado ?? 0),
    // Contador e historial personal exclusivo del turista logueado
    misCanjesCount: misCanjes.length,
    misCanjes,
    historialCanjes: mappedHistory
  };
}

function mapEventRow(row) {
  return {
    id: row.id,
    localidadId: row.localidad_id || 'carlos-paz',
    titulo: row.titulo,
    subtitulo: row.subtitulo || '',
    categoria: row.categoria || 'musica',
    categoriaLabel: row.categoria_label || 'Música & Festivales',
    fecha: row.fecha_texto || 'Próximamente',
    fechaCorta: {
      dia: row.dia_corto || '15',
      mes: row.mes_corto || 'NOV'
    },
    hora: row.hora || '20:00 hs',
    lugar: row.lugar || '',
    direccion: row.direccion || '',
    coordenadas: {
      lat: Number(row.lat ?? -31.4215),
      lng: Number(row.lng ?? -64.4985)
    },
    esDestacado: Boolean(row.es_destacado),
    esGratuito: Boolean(row.es_gratuito),
    precioLabel: row.precio_label || 'Entrada Libre y Gratuita',
    organizador: row.organizador || 'Secretaría de Turismo y Cultura',
    descripcion: row.descripcion || '',
    imagen:
      row.imagen_webp ||
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80',
    tags: Array.isArray(row.tags) ? row.tags : [],
    activo: row.activo !== false
  };
}

function mapReviewRow(row) {
  return {
    id: row.id,
    comercioId: row.comercio_id,
    autor: row.autor_alias || 'Turista',
    inicial: row.inicial || 'T',
    inicialBg: row.inicial_bg || 'bg-[#E5C07B] text-[#0B0B0E]',
    rating: Number(row.rating ?? 5),
    fecha: row.created_at
      ? new Date(row.created_at).toLocaleDateString('es-AR')
      : 'Reciente',
    comentario: row.comentario || '',
    likes: Number(row.likes ?? 0)
  };
}

/**
 * Carga inicial paralela de todas las entidades desde Supabase (Pasos 6.2, 6.3 y 6.4)
 */
export async function fetchAllDatabaseState() {
  if (!isSupabaseConfigured || !supabase) return null;

  try {
    const [
      locRes,
      catRes,
      bizRes,
      promoRes,
      canjesRes,
      evtRes,
      revRes,
      sessionRes
    ] = await Promise.all([
      supabase.from('localidades').select('*').order('distancia_km', { ascending: true }),
      supabase.from('categorias').select('*').eq('activa', true).order('orden', { ascending: true }),
      supabase.from('comercios').select('*').order('es_destacado', { ascending: false }),
      supabase.from('promociones').select('*').order('created_at', { ascending: false }),
      supabase.from('cupones_canjes').select('*').order('fecha_canje', { ascending: false }),
      supabase.from('eventos_municipales').select('*').order('es_destacado', { ascending: false }),
      supabase.from('resenas').select('*').order('created_at', { ascending: false }),
      supabase.auth.getSession()
    ]);

    // Si las tablas aún no fueron creadas en el proyecto Supabase, devolvemos null para conservar el fallback
    if (locRes.error || bizRes.error) {
      return null;
    }

    const userId = sessionRes?.data?.session?.user?.id || null;
    let savedRows = [];
    if (userId) {
      const savedRes = await supabase
        .from('guardados_usuario')
        .select('tipo, referencia_id')
        .eq('usuario_id', userId);
      if (!savedRes.error && savedRes.data) {
        savedRows = savedRes.data;
      }
    }

    const savedBizIds = savedRows
      .filter((s) => s.tipo === 'comercio')
      .map((s) => s.referencia_id);
    const savedEvtIds = savedRows
      .filter((s) => s.tipo === 'evento')
      .map((s) => s.referencia_id);
    const savedPromoIds = savedRows
      .filter((s) => s.tipo === 'promocion')
      .map((s) => s.referencia_id);

    const promoRows = promoRes.data || [];
    const canjesRows = canjesRes.data || [];
    const bizRows = bizRes.data || [];

    const approvedOrPausedBiz = [];
    const pendingBiz = [];
    const rejectedOwnedBiz = [];

    bizRows.forEach((bRow) => {
      const mainPromo =
        promoRows.find((p) => p.comercio_id === bRow.id && p.activa !== false) || null;
      const mapped = mapBusinessRow(bRow, mainPromo);
      if (bRow.estado === 'pendiente') {
        pendingBiz.push(mapped);
      } else if (bRow.estado === 'rechazado') {
        if (userId && bRow.owner_id === userId) {
          rejectedOwnedBiz.push(mapped);
        }
      } else {
        approvedOrPausedBiz.push(mapped);
      }
    });

    const mappedCoupons = promoRows.map((pRow) => {
      const parentBiz = bizRows.find((b) => b.id === pRow.comercio_id);
      const redemptions = canjesRows.filter((c) => c.promocion_id === pRow.id);
      return mapPromotionRow(
        pRow,
        parentBiz?.nombre,
        redemptions,
        savedPromoIds.includes(pRow.id),
        userId
      );
    });

    return {
      localities: (locRes.data || []).map(mapLocalityRow),
      categories: (catRes.data || []).map(mapCategoryRow),
      businesses: approvedOrPausedBiz,
      pendingBusinesses: pendingBiz,
      rejectedOwnedBusinesses: rejectedOwnedBiz,
      coupons: mappedCoupons,
      events: (evtRes.data || []).map(mapEventRow),
      reviews: (revRes.data || []).map(mapReviewRow),
      savedBusinessIds: savedBizIds,
      savedEventIds: savedEvtIds
    };
  } catch (err) {
    console.warn('[Database] Usando estado local mientras se configura Supabase:', err.message);
    return null;
  }
}

/* ============================================================================
   PASO 6.2: OPERACIONES DEL TURISTA EN SUPABASE
   ============================================================================ */

export async function syncToggleUserSavedInDb(tipo, referenciaId, isCurrentlySaved) {
  if (!isSupabaseConfigured || !supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id;
  if (!userId) return;

  if (isCurrentlySaved) {
    await supabase
      .from('guardados_usuario')
      .delete()
      .match({ usuario_id: userId, tipo, referencia_id: referenciaId });
  } else {
    await supabase.from('guardados_usuario').upsert({
      usuario_id: userId,
      tipo,
      referencia_id: referenciaId
    });
  }
}

export async function createReviewInDb(businessId, reviewObj) {
  if (!isSupabaseConfigured || !supabase) return;
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id || null;

  await supabase.from('resenas').insert({
    id: reviewObj.id,
    comercio_id: businessId,
    usuario_id: userId,
    autor_alias: reviewObj.autor,
    inicial: reviewObj.inicial,
    inicial_bg: reviewObj.inicialBg,
    rating: Number(reviewObj.rating),
    comentario: reviewObj.comentario,
    likes: 0
  });
}

/* ============================================================================
   PASO 6.3: OPERACIONES DEL COMERCIANTE EN SUPABASE (Y RPC DE CANJE QR)
   ============================================================================ */

export async function registerPendingBusinessInDb(newBiz) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData?.session?.user?.id || null;

  if (!userId) {
    return {
      ok: false,
      error: 'Debés iniciar sesión para enviar la solicitud de tu comercio.'
    };
  }

  const { error } = await supabase.from('comercios').insert({
    id: newBiz.id,
    owner_id: userId,
    localidad_id: newBiz.isNewLocalitySuggested
      ? newBiz.fallbackLocalityId || 'carlos-paz'
      : newBiz.localidadId,
    categoria_id: newBiz.isNewCategorySuggested
      ? newBiz.fallbackCategoryId || 'experiencias'
      : newBiz.categoriaId,
    nombre: newBiz.nombre,
    eslogan: newBiz.eslogan,
    descripcion: newBiz.descripcion || '',
    direccion: newBiz.direccion,
    horario: newBiz.horario,
    whatsapp_publico: newBiz.whatsapp,
    maps_link: newBiz.mapsLink || '',
    lat: Number(newBiz.coordenadas?.lat ?? -31.4225),
    lng: Number(newBiz.coordenadas?.lng ?? -64.4990),
    distancia_texto: newBiz.distancia || 'En la zona',
    distancia_km: Number(newBiz.distanciaKm ?? 0.5),
    fotos_webp: Array.isArray(newBiz.fotos) ? newBiz.fotos : [],
    es_destacado: false,
    estado: 'pendiente',
    propuesta_nueva_localidad: newBiz.isNewLocalitySuggested
      ? newBiz.suggestedLocalityData
      : null,
    propuesta_nuevo_rubro: newBiz.isNewCategorySuggested
      ? newBiz.categoriaNombre
      : null
  });

  if (error) {
    console.error('[DB registerPendingBusinessInDb]', error.message);
    return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}

export async function redeemCouponViaRpc(
  couponCodeOrId,
  comercioId = null,
  touristId = null,
  touristAlias = 'Turista Verificado'
) {
  if (!isSupabaseConfigured || !supabase) {
    return { data: null, error: 'Supabase no configurado en este entorno.' };
  }

  const { data, error } = await supabase.rpc('redeem_coupon_qr', {
    p_codigo: couponCodeOrId,
    p_comercio_id: comercioId,
    p_turista_id: touristId || null,
    p_turista_alias: touristAlias || 'Turista Verificado'
  });

  if (error) {
    console.warn('[RPC redeem_coupon_qr]', error.message);
    return { data: null, error: error.message };
  }
  return { data, error: null };
}

export async function createPromotionInDb(newCoupon) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };

  const { error } = await supabase.from('promociones').insert({
    id: newCoupon.id,
    comercio_id: newCoupon.comercioId,
    localidad_id: newCoupon.localidadId || 'carlos-paz',
    categoria_label: newCoupon.categoria || 'Comercio',
    titulo: newCoupon.titulo,
    descuento: newCoupon.descuento,
    codigo: newCoupon.codigo,
    imagen_webp: newCoupon.imagen || '',
    validez: newCoupon.validez || 'Válido todos los días',
    condiciones: newCoupon.condiciones || 'Presentando el QR en mostrador.',
    es_principal: true,
    activa: true,
    veces_usado: 0
  });

  if (error) {
    console.error('[DB createPromotionInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function updatePromotionInDb(couponId, updatedFields) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };

  const sqlPayload = {};
  if (updatedFields.titulo !== undefined) sqlPayload.titulo = updatedFields.titulo;
  if (updatedFields.descuento !== undefined) sqlPayload.descuento = updatedFields.descuento;
  if (updatedFields.validez !== undefined) sqlPayload.validez = updatedFields.validez;
  if (updatedFields.condiciones !== undefined) sqlPayload.condiciones = updatedFields.condiciones;
  if (updatedFields.imagen !== undefined) sqlPayload.imagen_webp = updatedFields.imagen;

  if (Object.keys(sqlPayload).length > 0) {
    const { error } = await supabase
      .from('promociones')
      .update(sqlPayload)
      .eq('id', couponId);
    if (error) {
      console.error('[DB updatePromotionInDb]', error.message);
      return { ok: false, error: error.message };
    }
  }
  return { ok: true, error: null };
}

export async function deletePromotionInDb(couponId) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('promociones')
    .delete()
    .eq('id', couponId);
  if (error) {
    console.error('[DB deletePromotionInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function togglePromotionActiveInDb(couponId, nextActive) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('promociones')
    .update({ activa: nextActive })
    .eq('id', couponId);
  if (error) {
    console.error('[DB togglePromotionActiveInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function updateBusinessFieldsInDb(businessId, updatedFields) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };

  const sqlPayload = {};
  if (updatedFields.nombre !== undefined) sqlPayload.nombre = updatedFields.nombre;
  if (updatedFields.eslogan !== undefined) sqlPayload.eslogan = updatedFields.eslogan;
  if (updatedFields.descripcion !== undefined) sqlPayload.descripcion = updatedFields.descripcion;
  if (updatedFields.direccion !== undefined) sqlPayload.direccion = updatedFields.direccion;
  if (updatedFields.horario !== undefined) sqlPayload.horario = updatedFields.horario;
  if (updatedFields.whatsapp !== undefined) sqlPayload.whatsapp_publico = updatedFields.whatsapp;
  if (updatedFields.localidadId !== undefined) sqlPayload.localidad_id = updatedFields.localidadId;
  if (updatedFields.categoriaId !== undefined) sqlPayload.categoria_id = updatedFields.categoriaId;
  if (Array.isArray(updatedFields.fotos)) sqlPayload.fotos_webp = updatedFields.fotos;

  if (Object.keys(sqlPayload).length > 0) {
    const { error } = await supabase
      .from('comercios')
      .update(sqlPayload)
      .eq('id', businessId);
    if (error) {
      console.error('[DB updateBusinessFieldsInDb]', error.message);
      return { ok: false, error: error.message };
    }
  }
  return { ok: true, error: null };
}

/* ============================================================================
   PASO 6.4: OPERACIONES DEL ADMINISTRADOR GENERAL EN SUPABASE
   ============================================================================ */

export async function approvePendingBusinessInDb(
  pendingBiz,
  finalLocalidadId,
  finalCategoriaId,
  markAsFeatured,
  newLocalityToInsert = null,
  newCategoryToInsert = null
) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };

  if (newLocalityToInsert) {
    const { error: locErr } = await supabase.from('localidades').upsert({
      id: newLocalityToInsert.id,
      nombre: newLocalityToInsert.nombre,
      subtitulo: newLocalityToInsert.subtitulo,
      provincia: newLocalityToInsert.provincia,
      distancia_km: newLocalityToInsert.distanciaKm,
      lat_centro: newLocalityToInsert.latCentro,
      lng_centro: newLocalityToInsert.lngCentro,
      radio_km: newLocalityToInsert.radioKm,
      activa: true
    });
    if (locErr) {
      console.error('[DB approvePendingBusinessInDb/localidades]', locErr.message);
      return { ok: false, error: locErr.message };
    }
  }

  if (newCategoryToInsert) {
    const { error: catErr } = await supabase.from('categorias').upsert({
      id: newCategoryToInsert.id,
      nombre: newCategoryToInsert.nombre,
      icono: newCategoryToInsert.icono || 'Tag',
      beneficio_max: newCategoryToInsert.beneficioMax || 'Descuentos Exclusivos',
      palabras_clave: Array.isArray(newCategoryToInsert.palabrasClave)
        ? newCategoryToInsert.palabrasClave
        : [newCategoryToInsert.nombre.toLowerCase()],
      orden: Number(newCategoryToInsert.orden ?? 99),
      activa: true
    });
    if (catErr) {
      console.error('[DB approvePendingBusinessInDb/categorias]', catErr.message);
      return { ok: false, error: catErr.message };
    }
  }

  const { error: bizErr } = await supabase
    .from('comercios')
    .update({
      localidad_id: finalLocalidadId,
      categoria_id: finalCategoriaId,
      es_destacado: Boolean(markAsFeatured),
      estado: 'aprobado',
      propuesta_nueva_localidad: null,
      propuesta_nuevo_rubro: null,
      motivo_rechazo: null
    })
    .eq('id', pendingBiz.id);

  if (bizErr) {
    console.error('[DB approvePendingBusinessInDb/comercios]', bizErr.message);
    return { ok: false, error: bizErr.message };
  }

  // Si el comercio aprobado pertenece a un usuario con rol 'tourist',
  // el Admin lo promueve automáticamente a rol 'merchant' para habilitar su Panel de Mostrador.
  if (pendingBiz.ownerId) {
    const { error: profErr } = await supabase
      .from('profiles')
      .update({ rol: 'merchant' })
      .eq('id', pendingBiz.ownerId)
      .eq('rol', 'tourist');
    if (profErr) {
      console.warn('[DB approvePendingBusinessInDb/profiles]', profErr.message);
    }
  }

  return { ok: true, error: null };
}

export async function rejectPendingBusinessInDb(pendingId, reason = '') {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('comercios')
    .update({
      estado: 'rechazado',
      motivo_rechazo: reason ? String(reason).trim() : null
    })
    .eq('id', pendingId);

  if (error) {
    console.error('[DB rejectPendingBusinessInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function deleteBusinessInDb(businessId) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('comercios')
    .delete()
    .eq('id', businessId);

  if (error) {
    console.error('[DB deleteBusinessInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function toggleFeaturedBusinessInDb(businessId, nextFeatured) {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase
    .from('comercios')
    .update({ es_destacado: nextFeatured })
    .eq('id', businessId);
}

export async function togglePauseBusinessInDb(businessId, nextEstado) {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase
    .from('comercios')
    .update({ estado: nextEstado })
    .eq('id', businessId);
}

export async function createLocalityInDb(newLoc) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase.from('localidades').upsert({
    id: newLoc.id,
    nombre: newLoc.nombre,
    subtitulo: newLoc.subtitulo,
    provincia: newLoc.provincia,
    distancia_km: Number(newLoc.distanciaKm ?? 50),
    lat_centro: Number(newLoc.latCentro),
    lng_centro: Number(newLoc.lngCentro),
    radio_km: Number(newLoc.radioKm ?? 15),
    activa: Boolean(newLoc.activa)
  });
  if (error) {
    console.error('[DB createLocalityInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function updateLocalityInDb(locId, updatedFields) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const sqlPayload = {};
  if (updatedFields.nombre !== undefined) sqlPayload.nombre = updatedFields.nombre;
  if (updatedFields.subtitulo !== undefined) sqlPayload.subtitulo = updatedFields.subtitulo;
  if (updatedFields.provincia !== undefined) sqlPayload.provincia = updatedFields.provincia;
  if (updatedFields.radioKm !== undefined) sqlPayload.radio_km = Number(updatedFields.radioKm);
  if (updatedFields.latCentro !== undefined) sqlPayload.lat_centro = Number(updatedFields.latCentro);
  if (updatedFields.lngCentro !== undefined) sqlPayload.lng_centro = Number(updatedFields.lngCentro);

  if (Object.keys(sqlPayload).length > 0) {
    const { error } = await supabase
      .from('localidades')
      .update(sqlPayload)
      .eq('id', locId);
    if (error) {
      console.error('[DB updateLocalityInDb]', error.message);
      return { ok: false, error: error.message };
    }
  }
  return { ok: true, error: null };
}

export async function toggleLocalityActiveInDb(locId, nextActiva) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('localidades')
    .update({ activa: nextActiva })
    .eq('id', locId);
  if (error) {
    console.error('[DB toggleLocalityActiveInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function deleteLocalityInDb(locId) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('localidades')
    .delete()
    .eq('id', locId);
  if (error) {
    console.error('[DB deleteLocalityInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function createEventInDb(newEvt) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase.from('eventos_municipales').insert({
    id: newEvt.id,
    localidad_id: newEvt.localidadId || 'carlos-paz',
    titulo: newEvt.titulo,
    subtitulo: newEvt.subtitulo || '',
    categoria: newEvt.categoria || 'musica',
    categoria_label: newEvt.categoriaLabel || 'Música & Festivales',
    fecha_texto: newEvt.fecha,
    dia_corto: newEvt.fechaCorta?.dia || '01',
    mes_corto: newEvt.fechaCorta?.mes || 'ENE',
    hora: newEvt.hora,
    lugar: newEvt.lugar,
    direccion: newEvt.direccion || '',
    lat: Number(newEvt.coordenadas?.lat ?? -31.4215),
    lng: Number(newEvt.coordenadas?.lng ?? -64.4985),
    es_destacado: Boolean(newEvt.esDestacado),
    es_gratuito: Boolean(newEvt.esGratuito),
    precio_label: newEvt.precioLabel,
    organizador: newEvt.organizador,
    descripcion: newEvt.descripcion,
    imagen_webp: newEvt.imagen,
    tags: Array.isArray(newEvt.tags) ? newEvt.tags : [],
    activo: true
  });
  if (error) {
    console.error('[DB createEventInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function updateEventInDb(evtId, updatedEvt) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('eventos_municipales')
    .update({
      localidad_id: updatedEvt.localidadId || 'carlos-paz',
      titulo: updatedEvt.titulo,
      subtitulo: updatedEvt.subtitulo || '',
      categoria: updatedEvt.categoria || 'musica',
      categoria_label: updatedEvt.categoriaLabel || 'Música & Festivales',
      fecha_texto: updatedEvt.fecha,
      dia_corto: updatedEvt.fechaCorta?.dia || '01',
      mes_corto: updatedEvt.fechaCorta?.mes || 'ENE',
      hora: updatedEvt.hora,
      lugar: updatedEvt.lugar,
      direccion: updatedEvt.direccion || '',
      lat: Number(updatedEvt.coordenadas?.lat ?? -31.4215),
      lng: Number(updatedEvt.coordenadas?.lng ?? -64.4985),
      es_destacado: Boolean(updatedEvt.esDestacado),
      es_gratuito: Boolean(updatedEvt.esGratuito),
      precio_label: updatedEvt.precioLabel,
      organizador: updatedEvt.organizador,
      descripcion: updatedEvt.descripcion,
      imagen_webp: updatedEvt.imagen,
      tags: Array.isArray(updatedEvt.tags) ? updatedEvt.tags : []
    })
    .eq('id', evtId);

  if (error) {
    console.error('[DB updateEventInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function toggleEventFeaturedInDb(evtId, nextFeatured) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('eventos_municipales')
    .update({ es_destacado: nextFeatured })
    .eq('id', evtId);
  if (error) {
    console.error('[DB toggleEventFeaturedInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function toggleEventActiveInDb(evtId, nextActivo) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('eventos_municipales')
    .update({ activo: nextActivo })
    .eq('id', evtId);
  if (error) {
    console.error('[DB toggleEventActiveInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function deleteEventInDb(evtId) {
  if (!isSupabaseConfigured || !supabase) return { ok: true, error: null };
  const { error } = await supabase
    .from('eventos_municipales')
    .delete()
    .eq('id', evtId);
  if (error) {
    console.error('[DB deleteEventInDb]', error.message);
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

/* ============================================================================
   REALTIME DE LOCALIDADES (TIEMPO REAL CON SUPABASE WEBSOCKETS)
   ============================================================================ */

export async function fetchLocalitiesFromDb() {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('localidades')
    .select('*')
    .order('distancia_km', { ascending: true });

  if (error || !data) return null;
  return data.map(mapLocalityRow);
}

export function subscribeToLocalitiesRealtime(onLocalitiesUpdated) {
  if (!isSupabaseConfigured || !supabase || !onLocalitiesUpdated) {
    return () => {};
  }

  const channel = supabase
    .channel('realtime-localidades')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'localidades' },
      async () => {
        const freshLocalities = await fetchLocalitiesFromDb();
        if (freshLocalities && freshLocalities.length > 0) {
          onLocalitiesUpdated(freshLocalities);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Registra en Supabase (+1 atómico vía RPC segura) una interacción real del usuario:
 * 'vistas_perfil' | 'clics_ruta_mapa' | 'clics_whatsapp'
 */
export async function incrementBusinessMetricInDb(comercioId, metricName) {
  if (!isSupabaseConfigured || !supabase || !comercioId) return;

  const { error } = await supabase.rpc('increment_business_metric', {
    p_comercio_id: comercioId,
    p_metric: metricName
  });

  if (error) {
    console.warn('[Metric RPC]', error.message);
  }
}

/**
 * Suma o resta 1 "Me gusta" en una reseña mediante RPC segura en PostgreSQL
 */
export async function toggleReviewLikeInDb(reviewId, delta = 1) {
  if (!isSupabaseConfigured || !supabase || !reviewId) return;

  const { error } = await supabase.rpc('toggle_review_like', {
    p_review_id: reviewId,
    p_delta: delta
  });

  if (error) {
    console.warn('[Review Like RPC]', error.message);
  }
}

/**
 * Suscripción en Tiempo Real (WebSockets) para el catálogo vivo del Home y la Ficha:
 * comercios, promociones, eventos municipales, categorías y reseñas.
 */
export function subscribeToCatalogRealtime(onCatalogChange) {
  if (!isSupabaseConfigured || !supabase || !onCatalogChange) {
    return () => {};
  }

  let debounceTimer = null;
  const triggerRefresh = () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      onCatalogChange();
    }, 300);
  };

  const channel = supabase
    .channel('realtime-home-catalog')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'comercios' }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'promociones' }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'cupones_canjes' }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'eventos_municipales' }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categorias' }, triggerRefresh)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'resenas' }, triggerRefresh)
    .subscribe();

  return () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    supabase.removeChannel(channel);
  };
}

/**
 * Suscripción en Tiempo Real específica para el modal de Cupón QR abierto por un Turista.
 * Detecta al instante cuando el comercio valida su QR en mostrador (INSERT en cupones_canjes).
 */
export function subscribeToTouristCouponRedemption({
  couponId,
  touristId,
  onRedeemed
}) {
  if (!isSupabaseConfigured || !supabase || !couponId || !touristId || !onRedeemed) {
    return () => {};
  }

  const channel = supabase
    .channel(`tourist-qr-${couponId}-${touristId}-${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'cupones_canjes',
        filter: `promocion_id=eq.${couponId}`
      },
      (payload) => {
        const row = payload?.new;
        if (row && row.turista_id === touristId) {
          onRedeemed(row);
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
