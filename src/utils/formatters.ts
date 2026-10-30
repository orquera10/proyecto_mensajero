/**
 * Normaliza nombres de sectores a formato Title Case (primer letra en mayúscula de cada palabra).
 * Ejemplos:
 * "MESA ENTRADA" -> "Mesa Entrada"
 * "SECRETARIA DE NIÑEZ" -> "Secretaria De Niñez"
 * "LINEA102" -> "Linea102"
 * "EQUIPO TECNICO" -> "Equipo Tecnico"
 */
export function formatSectorName(str?: string | null): string {
  if (!str || typeof str !== 'string') return ''
  return str
    .trim()
    .toLowerCase()
    .replace(/(?:^|[\s\-\/\(\).])[a-záéíóúñü]/gi, (letter) => letter.toUpperCase())
    .replace(/\s+/g, ' ')
}

/**
 * Obtiene la clave de fecha (YYYY-MM-DD) a partir de una fecha ISO o string SQL.
 */
export function getMessageDateKey(dateStr?: string | null): string {
  if (!dateStr) return ''
  try {
    const raw = String(dateStr).trim()
    const normalized = !raw.includes('T') && raw.includes(' ') ? raw.replace(' ', 'T') : raw
    const d = new Date(normalized)
    if (isNaN(d.getTime())) return ''
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  } catch {
    return ''
  }
}

/**
 * Formatea una fecha al estilo WhatsApp:
 * - "Hoy"
 * - "Ayer"
 * - Nombre del día de la semana si fue en los últimos 6 días (ej: "Lunes", "Miércoles")
 * - Día, mes y año si es anterior (ej: "15 de octubre de 2026" o "15/10/2026")
 */
export function formatChatDateDivider(dateStr?: string | null): string {
  if (!dateStr) return ''
  try {
    const raw = String(dateStr).trim()
    const normalized = !raw.includes('T') && raw.includes(' ') ? raw.replace(' ', 'T') : raw
    const msgDate = new Date(normalized)
    if (isNaN(msgDate.getTime())) return ''

    const today = new Date()
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const startOfMsg = new Date(msgDate.getFullYear(), msgDate.getMonth(), msgDate.getDate())

    const diffDays = Math.round((startOfToday.getTime() - startOfMsg.getTime()) / (1000 * 60 * 60 * 24))

    if (diffDays === 0) {
      return 'Hoy'
    }
    if (diffDays === 1) {
      return 'Ayer'
    }
    if (diffDays > 1 && diffDays < 7) {
      // Días de la semana en español con mayúscula inicial
      const dayName = msgDate.toLocaleDateString('es-ES', { weekday: 'long' })
      return dayName.charAt(0).toUpperCase() + dayName.slice(1)
    }

    // Si es del mismo año, día y mes (ej: "14 de agosto")
    if (msgDate.getFullYear() === today.getFullYear()) {
      return msgDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
    }

    // Si es de un año anterior, día, mes y año (ej: "28 de octubre de 2025")
    return msgDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
  } catch {
    return ''
  }
}
