import React, { useState, useMemo, useEffect, useRef } from 'react'
import {
  Search,
  ChevronDown,
  ChevronRight,
  FolderKanban,
  Star,
  Megaphone,
  ChevronsUpDown,
  ChevronsDownUp,
  MessageSquare,
  Pin,
  PinOff,
  X,
} from 'lucide-react'
import type { User, Sector, PresenceStatus } from '../types'
import { apiService, sanitizeName, formatMessageTime, formatMessageSnippet } from '../services/apiService'
import { formatSectorName } from '../utils/formatters'

interface SidebarProps {
  users: User[]
  sectors: Sector[]
  activeUser: User | null
  onSelectUser: (user: User) => void
  currentUserId: number
  isBroadcastActive?: boolean
  onSelectBroadcast?: () => void
  broadcastUnreadCount?: number
}

interface SectorNode {
  sectorId: number | null
  sectorName: string
  sectorColor: string
  parent_id?: number | null
  users: User[]
  children: SectorNode[]
}

const presenceColors: Record<PresenceStatus, string> = {
  online: 'bg-emerald-500 shadow-emerald-500/50',
  away: 'bg-amber-500 shadow-amber-500/50',
  dnd: 'bg-rose-500 shadow-rose-500/50',
  offline: 'bg-slate-500 shadow-slate-500/50',
}

const presenceLabels: Record<PresenceStatus, string> = {
  online: 'Disponible',
  away: 'Ausente',
  dnd: 'Ocupado',
  offline: 'Desconectado',
}

const SectorTreeItem: React.FC<{
  node: SectorNode
  activeUser: User | null
  onSelectUser: (user: User) => void
  collapsedSectors: Record<string, boolean>
  toggleSector: (key: string, defaultCollapsed?: boolean) => void
  toggleBranch: (node: SectorNode, defaultCollapsed?: boolean) => void
  searchQuery: string
  level?: number
}> = ({
  node,
  activeUser,
  onSelectUser,
  collapsedSectors,
  toggleSector,
  toggleBranch,
  searchQuery,
  level = 0,
}) => {
  const key = String(node.sectorId || 'unassigned')
  // Por defecto al iniciar: el sector principal (raíz) está desplegado (false),
  // y todos los subsectores están comprimidos (true).
  const isDefaultCollapsed = level > 0 || Boolean(node.parent_id) || node.sectorId === null
  const isCollapsed = searchQuery
    ? false
    : collapsedSectors[key] !== undefined
    ? collapsedSectors[key]
    : isDefaultCollapsed

  const getTotalUsersCount = (n: SectorNode): number => {
    return n.users.length + n.children.reduce((acc, c) => acc + getTotalUsersCount(c), 0)
  }

  const getTotalOnlineCount = (n: SectorNode): number => {
    return (
      n.users.filter((u) => u.presence !== 'offline').length +
      n.children.reduce((acc, c) => acc + getTotalOnlineCount(c), 0)
    )
  }

  const getTotalUnreadCount = (n: SectorNode): number => {
    return (
      n.users.reduce((acc, u) => acc + (u.unreadCount || 0), 0) +
      n.children.reduce((acc, c) => acc + getTotalUnreadCount(c), 0)
    )
  }

  const totalUsersInBranch = getTotalUsersCount(node)
  const totalOnlineInBranch = getTotalOnlineCount(node)
  const totalUnreadInBranch = getTotalUnreadCount(node)

  if (searchQuery && totalUsersInBranch === 0) return null

  return (
    <div
      className={`rounded-xl transition-all ${
        level === 0
          ? `bg-slate-950/40 border ${
              totalUnreadInBranch > 0
                ? 'border-blue-500/60 shadow-sm shadow-blue-500/10'
                : 'border-slate-800/60'
            } overflow-hidden mb-2`
          : 'mt-1.5'
      }`}
    >
      {/* Sector Header */}
      <div
        onClick={() => toggleSector(key, isDefaultCollapsed)}
        style={{ paddingLeft: `${Math.max(12, level * 16 + 12)}px` }}
        className={`group/sector flex w-full min-w-0 overflow-hidden items-center justify-between py-2 sm:py-1.5 pr-3 text-left text-sm font-semibold transition cursor-pointer select-none ${
          level === 0
            ? 'text-slate-200 hover:bg-slate-800/60'
            : 'text-slate-300 hover:bg-slate-800/40 rounded-lg'
        }`}
      >
        <div className="flex items-center gap-2 truncate min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              toggleSector(key, isDefaultCollapsed)
            }}
            title={isCollapsed ? `Desplegar sector ${node.sectorName}` : `Comprimir sector ${node.sectorName}`}
            className={`p-1 rounded-md transition-colors shrink-0 cursor-pointer ${
              isCollapsed
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-blue-400 bg-blue-500/15 hover:bg-blue-500/25'
            }`}
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: node.sectorColor }}
          />
          <span className={`truncate ${totalUnreadInBranch > 0 ? 'text-white font-bold' : ''}`}>
            {node.sectorName}
          </span>
          {node.children.length > 0 && (
            <span className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[10px] font-normal text-slate-400 shrink-0">
              {node.children.length} {node.children.length === 1 ? 'subsector' : 'subsectores'}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 ml-1">
          {node.children.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                toggleBranch(node, isDefaultCollapsed)
              }}
              title={
                isCollapsed
                  ? `Desplegar todo el sector ${node.sectorName} y subsectores`
                  : `Comprimir todo el sector ${node.sectorName} y subsectores`
              }
              className="p-1 rounded-md text-slate-400 hover:text-blue-400 hover:bg-slate-800 transition cursor-pointer"
            >
              {isCollapsed ? (
                <ChevronsUpDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronsDownUp className="h-3.5 w-3.5" />
              )}
            </button>
          )}
          {totalUnreadInBranch > 0 && (
            <span
              title={`${totalUnreadInBranch} mensaje${totalUnreadInBranch > 1 ? 's' : ''} nuevo${totalUnreadInBranch > 1 ? 's' : ''} en este sector`}
              className="flex h-5 min-w-[20px] px-1.5 shrink-0 items-center justify-center rounded-full bg-blue-500 text-[10px] font-bold text-white shadow-md shadow-blue-500/30 animate-pulse"
            >
              {totalUnreadInBranch > 99 ? '99+' : totalUnreadInBranch}
            </span>
          )}
          <span className="text-xs text-slate-400 font-normal">
            {totalOnlineInBranch}/{totalUsersInBranch}
          </span>
        </div>
      </div>

      {/* Expanded Content: Direct Users + Subsectors */}
      {!isCollapsed && (
        <div className={level === 0 ? 'px-1.5 pb-2 pt-0.5 space-y-1' : 'pl-1.5 space-y-1'}>
          {/* Direct Sector Users */}
          {node.users.map((user) => {
            const isActive = activeUser?.id === user.id

            const displayName = sanitizeName(user.display_name)

            return (
              <button
                key={user.id}
                onClick={() => onSelectUser(user)}
                title={`${displayName}${user.sector_short_path ? ` • ${user.sector_short_path}` : ''}`}
                style={{ paddingLeft: `${Math.max(28, level * 16 + 32)}px` }}
                className={`flex w-full min-w-0 overflow-hidden items-center gap-3 rounded-lg py-2.5 sm:py-2 pr-2.5 min-h-[48px] active:scale-[0.99] text-left transition cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'hover:bg-slate-800/70 text-slate-300'
                }`}
              >
                {/* Avatar with Status Dot */}
                <div className="relative shrink-0">
                  {user.avatar_url ? (
                    <img
                      src={
                        user.avatar_url.startsWith('http') || user.avatar_url.startsWith('data:')
                          ? user.avatar_url
                          : `${apiService.getServerUrl()}${user.avatar_url}`
                      }
                      alt={displayName}
                      className="h-9 w-9 rounded-lg object-cover border border-slate-700/50"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none'
                        const fallback = e.currentTarget.parentElement?.querySelector('.avatar-fallback') as HTMLElement
                        if (fallback) fallback.style.display = 'flex'
                      }}
                    />
                  ) : null}
                  <div
                    className={`avatar-fallback h-9 w-9 items-center justify-center rounded-lg font-bold text-xs ${
                      user.avatar_url ? 'hidden' : 'flex'
                    } ${
                      isActive ? 'bg-blue-700 text-white' : 'bg-slate-800 text-blue-400'
                    }`}
                  >
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-900 ${
                      presenceColors[user.presence]
                    }`}
                    title={presenceLabels[user.presence]}
                  />
                </div>

                {/* User Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 truncate">
                      <span
                        className={`truncate text-[13.5px] ${
                          user.unreadCount && user.unreadCount > 0 && !isActive
                            ? 'font-bold text-white'
                            : 'font-semibold'
                        }`}
                      >
                        {displayName}
                      </span>
                      {user.is_leader && (
                        <span title="Encargado del Sector" className="inline-flex items-center">
                          <Star
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive ? 'text-amber-200 fill-amber-300' : 'text-amber-400 fill-amber-400'
                            }`}
                          />
                        </span>
                      )}
                    </div>
                    {user.lastMessageTime && (
                      <span
                        className={`text-[11px] shrink-0 ml-1 ${
                          user.unreadCount && user.unreadCount > 0 && !isActive
                            ? 'text-blue-400 font-bold'
                            : isActive
                            ? 'text-blue-200'
                            : 'text-slate-500'
                        }`}
                      >
                        {formatMessageTime(user.lastMessageTime)}
                      </span>
                    )}
                  </div>

                  {searchQuery && user.sector_short_path && (
                    <p className="truncate text-[11px] text-blue-300/80 font-medium leading-tight">
                      {user.sector_short_path}
                    </p>
                  )}

                  <p
                    className={`truncate text-xs ${
                      user.unreadCount && user.unreadCount > 0 && !isActive
                        ? 'text-blue-200 font-medium'
                        : isActive
                        ? 'text-blue-100'
                        : 'text-slate-400'
                    }`}
                  >
                    {formatMessageSnippet(user.lastMessage) || user.statusText || presenceLabels[user.presence]}
                  </p>
                </div>

                {/* Unread badge */}
                {user.unreadCount && user.unreadCount > 0 && !isActive ? (
                  <span className="flex h-5 min-w-[20px] px-1.5 shrink-0 items-center justify-center rounded-full bg-blue-500 text-[10px] font-bold text-white shadow-md shadow-blue-500/30 animate-pulse">
                    {user.unreadCount > 99 ? '99+' : user.unreadCount}
                  </span>
                ) : null}
              </button>
            )
          })}

          {/* Recursive Subsectors */}
          {node.children.map((childNode) => (
            <div key={childNode.sectorId} className="border-l border-slate-800/80 ml-2.5 pl-1">
              <SectorTreeItem
                node={childNode}
                activeUser={activeUser}
                onSelectUser={onSelectUser}
                collapsedSectors={collapsedSectors}
                toggleSector={toggleSector}
                toggleBranch={toggleBranch}
                searchQuery={searchQuery}
                level={level + 1}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export const Sidebar: React.FC<SidebarProps> = ({
  users,
  sectors,
  activeUser,
  onSelectUser,
  currentUserId,
  isBroadcastActive = false,
  onSelectBroadcast,
  broadcastUnreadCount = 0,
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [collapsedSectors, setCollapsedSectors] = useState<Record<string, boolean>>({})
  const hasInitializedCollapseRef = useRef(false)

  // Modo de visualización: 'sectors' (por sectores/organigrama) o 'chats' (conversaciones estilo WhatsApp)
  const [viewMode, setViewMode] = useState<'sectors' | 'chats'>(() => {
    try {
      return (localStorage.getItem('mensajero_sidebar_view') as 'sectors' | 'chats') || 'sectors'
    } catch {
      return 'sectors'
    }
  })

  // Lista de IDs de usuarios con conversaciones fijadas arriba
  const [pinnedUserIds, setPinnedUserIds] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('mensajero_pinned_chats') || '[]')
    } catch {
      return []
    }
  })

  const togglePinUser = (userId: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    setPinnedUserIds((prev) => {
      const isPinned = prev.includes(userId)
      const next = isPinned ? prev.filter((id) => id !== userId) : [userId, ...prev]
      try {
        localStorage.setItem('mensajero_pinned_chats', JSON.stringify(next))
      } catch (err) {
        console.error('Error saving pinned chats:', err)
      }
      return next
    })
  }

  const handleSetViewMode = (mode: 'sectors' | 'chats') => {
    setViewMode(mode)
    try {
      localStorage.setItem('mensajero_sidebar_view', mode)
    } catch (err) {
      console.error('Error saving view mode:', err)
    }
  }

  // Por defecto al iniciar sesión: sólo el sector principal (raíz) queda desplegado,
  // y todos sus subsectores quedan comprimidos.
  useEffect(() => {
    if (sectors.length === 0 || hasInitializedCollapseRef.current) return
    hasInitializedCollapseRef.current = true

    const initial: Record<string, boolean> = {}
    for (const s of sectors) {
      // Si tiene parent_id es un subsector -> comprimido por defecto (true)
      // Si no tiene parent_id es la raíz principal -> desplegado (false)
      initial[String(s.id)] = Boolean(s.parent_id)
    }
    initial['unassigned'] = true
    setCollapsedSectors(initial)
  }, [sectors])

  const toggleSector = (sectorKey: string, defaultCollapsed = false) => {
    setCollapsedSectors((prev) => {
      const current = prev[sectorKey] !== undefined ? prev[sectorKey] : defaultCollapsed
      return {
        ...prev,
        [sectorKey]: !current,
      }
    })
  }

  const toggleBranch = (targetNode: SectorNode, defaultCollapsed = false) => {
    const collectKeys = (n: SectorNode): string[] => {
      const keys = [String(n.sectorId || 'unassigned')]
      for (const c of n.children) {
        keys.push(...collectKeys(c))
      }
      return keys
    }
    const branchKeys = collectKeys(targetNode)
    const targetKey = String(targetNode.sectorId || 'unassigned')
    setCollapsedSectors((prev) => {
      const isCurrentlyCollapsed =
        prev[targetKey] !== undefined ? prev[targetKey] : defaultCollapsed
      const next = { ...prev }
      for (const k of branchKeys) {
        next[k] = !isCurrentlyCollapsed
      }
      return next
    })
  }

  const expandAll = () => {
    const next: Record<string, boolean> = {}
    for (const s of sectors) {
      next[String(s.id)] = false
    }
    next['unassigned'] = false
    setCollapsedSectors(next)
  }

  const collapseAll = () => {
    const next: Record<string, boolean> = {}
    for (const s of sectors) {
      next[String(s.id)] = true
    }
    next['unassigned'] = true
    setCollapsedSectors(next)
  }

  // Auto-desplegar sectores y subsectores que contengan mensajes sin leer
  useEffect(() => {
    const unreadUsers = users.filter((u) => u.unreadCount && u.unreadCount > 0 && u.id !== currentUserId)
    if (unreadUsers.length === 0) return

    setCollapsedSectors((prev) => {
      let changed = false
      const next = { ...prev }
      for (const u of unreadUsers) {
        let sId: number | null | undefined = u.sector_id
        while (sId) {
          const key = String(sId)
          if (next[key] === true) {
            next[key] = false
            changed = true
          }
          const sec = sectors.find((s) => s.id === sId)
          sId = sec?.parent_id
        }
      }
      return changed ? next : prev
    })
  }, [users, sectors, currentUserId])

  // Filter and build tree of sectors & subsectors
  const sectorTree = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    const otherUsers = users.filter((u) => {
      if (u.id === currentUserId) return false
      const uname = (u.username || '').toLowerCase().trim()
      const dname = (u.display_name || '').toLowerCase().trim()
      if (uname === 'admin' || dname.includes('administrador del sistema') || dname.includes('administrador sistema')) {
        return false
      }
      return true
    })

    const filtered = otherUsers.filter((u) => {
      if (!q) return true
      return (
        u.display_name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.sector_name && u.sector_name.toLowerCase().includes(q)) ||
        (u.sector_full_path && u.sector_full_path.toLowerCase().includes(q))
      )
    })

    // 1. Create nodes map for all sectors
    const nodeMap = new Map<number, SectorNode>()
    for (const s of sectors) {
      nodeMap.set(s.id, {
        sectorId: s.id,
        sectorName: formatSectorName(s.name),
        sectorColor: s.color || '#3b82f6',
        parent_id: s.parent_id || null,
        users: [],
        children: [],
      })
    }

    // 2. Put matching users into sector nodes
    const unassignedUsers: User[] = []
    for (const u of filtered) {
      if (u.sector_id && nodeMap.has(u.sector_id)) {
        nodeMap.get(u.sector_id)!.users.push(u)
      } else {
        unassignedUsers.push(u)
      }
    }

    // 3. Sort users inside each node: Encargados (leaders) first, then presence, then name
    for (const node of nodeMap.values()) {
      node.users.sort((a, b) => {
        // Leader first
        if (Boolean(a.is_leader) !== Boolean(b.is_leader)) {
          return a.is_leader ? -1 : 1
        }
        const order: Record<PresenceStatus, number> = {
          online: 0,
          away: 1,
          dnd: 2,
          offline: 3,
        }
        if (order[a.presence] !== order[b.presence]) {
          return order[a.presence] - order[b.presence]
        }
        return a.display_name.localeCompare(b.display_name)
      })
    }

    // 4. Assemble tree (attach children to parents, collect roots)
    const rootNodes: SectorNode[] = []
    for (const node of nodeMap.values()) {
      if (node.parent_id && nodeMap.has(node.parent_id)) {
        nodeMap.get(node.parent_id)!.children.push(node)
      } else {
        rootNodes.push(node)
      }
    }

    // Sort subsectors alphabetically
    const sortSubsectors = (nodes: SectorNode[]) => {
      nodes.sort((a, b) => a.sectorName.localeCompare(b.sectorName))
      for (const n of nodes) {
        if (n.children.length > 0) sortSubsectors(n.children)
      }
    }
    sortSubsectors(rootNodes)

    // Add unassigned users if any
    if (unassignedUsers.length > 0) {
      rootNodes.push({
        sectorId: null,
        sectorName: 'Sin Sector Asignado',
        sectorColor: '#64748b',
        users: unassignedUsers,
        children: [],
      })
    }

    return rootNodes
  }, [users, sectors, searchQuery, currentUserId])

  // Lista ordenada para la vista "Conversaciones" (Estilo WhatsApp)
  const chatList = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    const validUsers = users.filter((u) => {
      if (u.id === currentUserId) return false
      const uname = (u.username || '').toLowerCase().trim()
      const dname = (u.display_name || '').toLowerCase().trim()
      if (uname === 'admin' || dname.includes('administrador del sistema') || dname.includes('administrador sistema')) {
        return false
      }
      if (!q) return true
      return (
        u.display_name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.sector_name && u.sector_name.toLowerCase().includes(q)) ||
        (u.sector_full_path && u.sector_full_path.toLowerCase().includes(q))
      )
    })

    return [...validUsers].sort((a, b) => {
      // 1. Fijados arriba (Pinned chats)
      const aPinned = pinnedUserIds.includes(a.id)
      const bPinned = pinnedUserIds.includes(b.id)
      if (aPinned !== bPinned) return aPinned ? -1 : 1

      // Si ambos están fijados, respetar el orden del array de fijados
      if (aPinned && bPinned) {
        return pinnedUserIds.indexOf(a.id) - pinnedUserIds.indexOf(b.id)
      }

      // 2. Mensajes sin leer tienen prioridad alta
      const aUnread = (a.unreadCount && a.unreadCount > 0) ? 1 : 0
      const bUnread = (b.unreadCount && b.unreadCount > 0) ? 1 : 0
      if (aUnread !== bUnread) return bUnread - aUnread

      // 3. Fecha/hora del último mensaje (más reciente primero)
      const aTime = a.lastMessageTime ? new Date(a.lastMessageTime).getTime() : 0
      const bTime = b.lastMessageTime ? new Date(b.lastMessageTime).getTime() : 0
      if (aTime !== bTime) return bTime - aTime

      // 4. Conectados primero
      const presenceOrder: Record<PresenceStatus, number> = {
        online: 0,
        away: 1,
        dnd: 2,
        offline: 3,
      }
      if (presenceOrder[a.presence] !== presenceOrder[b.presence]) {
        return presenceOrder[a.presence] - presenceOrder[b.presence]
      }

      // 5. Nombre alfabético
      return a.display_name.localeCompare(b.display_name)
    })
  }, [users, searchQuery, currentUserId, pinnedUserIds])

  const otherUsers = users.filter((u) => u.id !== currentUserId)
  const totalUsers = otherUsers.length
  const onlineUsers = otherUsers.filter((u) => u.presence !== 'offline').length

  return (
    <aside className="flex h-full w-full shrink-0 flex-col border-r border-slate-800 bg-slate-900/95 overflow-hidden">
      {/* Header with View Selector & Stats */}
      <div className="shrink-0 p-3 sm:p-3.5 border-b border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          {/* Tab Selector: Sectores vs Conversaciones */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 shadow-inner">
            <button
              type="button"
              onClick={() => handleSetViewMode('sectors')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'sectors'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Ver por estructura de sectores y subsectores"
            >
              <FolderKanban className="h-3.5 w-3.5" />
              <span>Sectores</span>
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('chats')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                viewMode === 'chats'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Ver como lista de conversaciones estilo WhatsApp (recientes primero)"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Chats</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              title="Usuarios conectados / Total de usuarios"
              className="text-xs font-semibold text-slate-300 bg-slate-800/90 border border-slate-700/60 px-2 py-0.5 rounded-full"
            >
              {onlineUsers}/{totalUsers}
            </span>

            {viewMode === 'sectors' && (
              <div className="flex items-center bg-slate-800/80 border border-slate-700/60 rounded-lg p-0.5 shadow-sm">
                <button
                  type="button"
                  onClick={expandAll}
                  title="Desplegar todos los sectores"
                  className="p-1 rounded-md text-slate-400 hover:text-blue-400 hover:bg-slate-700/60 transition cursor-pointer"
                >
                  <ChevronsUpDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  title="Comprimir todos los sectores"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-700/60 transition cursor-pointer"
                >
                  <ChevronsDownUp className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={viewMode === 'sectors' ? 'Buscar por usuario o sector...' : 'Buscar conversación o contacto...'}
            className="w-full rounded-xl border border-slate-800 bg-slate-950/70 py-1.5 pr-8 pl-9 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              title="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Pinned Broadcast Channel (Canal de Difusión e Información) */}
      {!searchQuery && (
        <div className="p-2 border-b border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={onSelectBroadcast}
            className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition cursor-pointer active:scale-[0.99] ${
              isBroadcastActive
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30 ring-1 ring-blue-400/40'
                : broadcastUnreadCount > 0
                ? 'hover:bg-slate-800/80 text-slate-200 bg-slate-950/60 border border-rose-500/50 shadow-sm shadow-rose-500/10'
                : 'hover:bg-slate-800/80 text-slate-200 bg-slate-950/40 border border-slate-800/70'
            }`}
          >
            <div className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-md ${
              isBroadcastActive
                ? 'bg-white/20'
                : 'bg-gradient-to-tr from-blue-500 to-indigo-600 shadow-indigo-500/20'
            }`}>
              <Megaphone className="h-5 w-5" />
              {broadcastUnreadCount > 0 && !isBroadcastActive && (
                <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] px-1 items-center justify-center rounded-full bg-rose-500 text-[10px] font-black text-white ring-2 ring-slate-900 shadow-sm animate-pulse">
                  {broadcastUnreadCount > 9 ? '9+' : broadcastUnreadCount}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className={`font-bold text-sm truncate ${broadcastUnreadCount > 0 && !isBroadcastActive ? 'text-white' : ''}`}>
                  Avisos y Difusión
                </span>
                {broadcastUnreadCount > 0 && !isBroadcastActive && (
                  <span
                    title={`${broadcastUnreadCount} comunicado${broadcastUnreadCount > 1 ? 's' : ''} nuevo${broadcastUnreadCount > 1 ? 's' : ''}`}
                    className="flex h-5 min-w-[20px] px-1.5 shrink-0 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white shadow-md shadow-rose-500/30 animate-pulse"
                  >
                    {broadcastUnreadCount > 99 ? '99+' : broadcastUnreadCount}
                  </span>
                )}
              </div>
              <p className={`text-xs truncate leading-tight ${isBroadcastActive ? 'text-blue-100' : 'text-slate-400'}`}>
                Comunicados Institucionales
              </p>
            </div>
          </button>
        </div>
      )}

      {/* Main Content: Sectors Tree OR WhatsApp-style Chats List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {viewMode === 'sectors' ? (
          sectorTree.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {totalUsers === 0 ? 'Cargando usuarios...' : 'No se encontraron coincidencias.'}
            </div>
          ) : (
            sectorTree.map((rootNode) => (
              <SectorTreeItem
                key={rootNode.sectorId || 'unassigned'}
                node={rootNode}
                activeUser={activeUser}
                onSelectUser={onSelectUser}
                collapsedSectors={collapsedSectors}
                toggleSector={toggleSector}
                toggleBranch={toggleBranch}
                searchQuery={searchQuery}
                level={0}
              />
            ))
          )
        ) : (
          /* VISTA DE CONVERSACIONES (CHATS ESTILO WHATSAPP) */
          chatList.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {totalUsers === 0 ? 'Cargando conversaciones...' : 'No se encontraron coincidencias.'}
            </div>
          ) : (
            chatList.map((user) => {
              const isActive = activeUser?.id === user.id
              const isPinned = pinnedUserIds.includes(user.id)
              const serverUrl = apiService.getServerUrl()

              return (
                <div
                  key={user.id}
                  onClick={() => onSelectUser(user)}
                  className={`group relative flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition cursor-pointer select-none ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                      : 'hover:bg-slate-800/60 text-slate-300'
                  }`}
                >
                  {/* Avatar con presencia */}
                  <div className="relative shrink-0">
                    {user.avatar_url ? (
                      <img
                        src={
                          user.avatar_url.startsWith('http') || user.avatar_url.startsWith('data:')
                            ? user.avatar_url
                            : `${serverUrl}${user.avatar_url}`
                        }
                        alt={sanitizeName(user.display_name)}
                        className="h-10 w-10 rounded-full object-cover border border-slate-700/60"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none'
                          const fallback = e.currentTarget.parentElement?.querySelector('.chat-avatar-fallback') as HTMLElement
                          if (fallback) fallback.style.display = 'flex'
                        }}
                      />
                    ) : null}
                    <div
                      className={`chat-avatar-fallback h-10 w-10 items-center justify-center rounded-full text-xs font-bold border border-slate-700/60 ${
                        user.avatar_url ? 'hidden' : 'flex'
                      } ${
                        isActive ? 'bg-blue-700 text-white' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {user.display_name
                        ? user.display_name
                            .split(' ')
                            .map((n) => n[0])
                            .slice(0, 2)
                            .join('')
                            .toUpperCase()
                        : 'U'}
                    </div>
                    <span
                      className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-slate-900 ${
                        presenceColors[user.presence]
                      }`}
                    />
                  </div>

                  {/* Info: Nombre, Sector y Último Mensaje */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1 mb-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`font-semibold text-sm truncate ${
                            isActive ? 'text-white' : 'text-slate-200'
                          }`}
                        >
                          {sanitizeName(user.display_name)}
                        </span>
                        {user.is_leader && (
                          <span title="Encargado del Sector">
                            <Star className="h-3 w-3 fill-amber-400 text-amber-400 shrink-0" />
                          </span>
                        )}
                        {isPinned && (
                          <span title="Conversación fijada">
                            <Pin className="h-3 w-3 fill-blue-400 text-blue-400 shrink-0 rotate-45" />
                          </span>
                        )}
                      </div>

                      {/* Hora del último mensaje */}
                      {user.lastMessageTime && (
                        <span
                          className={`text-[10px] shrink-0 font-medium ${
                            user.unreadCount && user.unreadCount > 0 && !isActive
                              ? 'text-blue-300 font-bold'
                              : isActive
                              ? 'text-blue-200'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatMessageTime(user.lastMessageTime)}
                        </span>
                      )}
                    </div>

                    {/* Sector */}
                    {user.sector_short_path && (
                      <p
                        className={`truncate text-[10px] font-medium leading-tight mb-0.5 ${
                          isActive ? 'text-blue-200' : 'text-slate-400'
                        }`}
                      >
                        {user.sector_short_path}
                      </p>
                    )}

                    {/* Vista previa del último mensaje */}
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`truncate text-xs ${
                          user.unreadCount && user.unreadCount > 0 && !isActive
                            ? 'text-white font-medium'
                            : isActive
                            ? 'text-blue-100'
                            : 'text-slate-400'
                        }`}
                      >
                        {formatMessageSnippet(user.lastMessage) || user.statusText || presenceLabels[user.presence]}
                      </p>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Botón para fijar/desfijar conversación */}
                        <button
                          type="button"
                          onClick={(e) => togglePinUser(user.id, e)}
                          title={isPinned ? 'Desfijar chat' : 'Fijar chat arriba'}
                          className={`p-1 rounded-md transition cursor-pointer ${
                            isPinned
                              ? 'text-blue-400 hover:text-blue-300 hover:bg-slate-800'
                              : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>

                        {/* Badge de mensajes no leídos */}
                        {user.unreadCount && user.unreadCount > 0 && !isActive ? (
                          <span className="flex h-5 min-w-[20px] px-1.5 items-center justify-center rounded-full bg-blue-500 text-[10px] font-bold text-white shadow-md shadow-blue-500/30 animate-pulse">
                            {user.unreadCount > 99 ? '99+' : user.unreadCount}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })
          )
        )}
      </div>
    </aside>
  )
}
