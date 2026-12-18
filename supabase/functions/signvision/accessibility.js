import crypto from 'node:crypto'
import rateLimit from 'npm:express-rate-limit@7.5.1'

const roomKinds = {
    queue: { title: 'Silent Queue', action: 'Call this ticket', lifetimeHours: 4 },
    bell: { title: 'Vibration Doorbell', action: 'Ring the doorbell', lifetimeHours: 168 },
    announcements: { title: 'Visual Announcements', action: 'Send announcement', lifetimeHours: 12 },
}
const visitorOrigin = "https://signvision-accessibility.betterhutch512.chatgpt.site"
const hash = value => crypto.createHash('sha256').update(value).digest('hex')
const random = size => crypto.randomBytes(size).toString('hex')
const validWriter = value => typeof value === 'string' && /^[a-f0-9]{48}$/.test(value)
const roomFields = 'id,kind,title,expires_at,events'

export function mountAccessibility(app, supabase, authenticate) {
    const route = handler => async (req, res) => {
        res.set('Cache-Control', 'no-store')
        try {
            await handler(req, res)
        } catch (error) {
            console.error('Accessibility route failed', error.code ?? error.name)
            res.status(503).json({error: 'Accessibility service is temporarily unavailable.'})
        }
    }

    app.post('/api/accessibility/rooms', authenticate, rateLimit({windowMs:60_000, limit:12}), route(async (req, res) => {
        const {kind, title} = req.body ?? {}
        if (!Object.hasOwn(roomKinds, kind) || typeof title !== 'string' || title.trim().length < 1 || title.trim().length > 60) {
            return res.status(400).json({error:'Choose a room type and enter a title up to 60 characters.'})
        }
        const now = new Date()
        const cleanup = await supabase.from('accessibility_rooms').delete().lt('expires_at', now.toISOString())
        if (cleanup.error) throw cleanup.error
        const active = await supabase.from('accessibility_rooms').select('id', {count:'exact',head:true})
            .eq('owner_id', req.user.id).gt('expires_at', now.toISOString())
        if (active.error) throw active.error
        if (active.count >= 12) return res.status(409).json({error:'Close an active room before making another.'})
        const writer = random(24)
        const {data,error} = await supabase.from('accessibility_rooms').insert({
            id: random(8), owner_id: req.user.id, kind, title:title.trim(), writer_hash:hash(writer),
            expires_at:new Date(now.getTime() + roomKinds[kind].lifetimeHours * 3_600_000).toISOString(),
        }).select(roomFields).single()
        if (error) throw error
        res.status(201).json({...data, writer, share_url: visitorOrigin + "/#" + writer})
    }))

    app.get('/api/accessibility/rooms/:id', authenticate, route(async (req,res) => {
        const id = req.params.id.toLowerCase()
        if (!/^[a-f0-9]{16}$/.test(id)) return res.status(404).json({error:'Room unavailable.'})
        const {data,error} = await supabase.from('accessibility_rooms').select(roomFields + ',owner_id')
            .eq('id',id).gt('expires_at',new Date().toISOString()).maybeSingle()
        if (error) throw error
        if (!data || (data.owner_id !== req.user.id && data.kind !== 'announcements')) {
            return res.status(404).json({error:'Room unavailable or expired.'})
        }
        const {owner_id, ...room} = data
        res.json(room)
    }))

    app.delete('/api/accessibility/rooms/:id', authenticate, route(async (req,res) => {
        const {error} = await supabase.from('accessibility_rooms').delete()
            .eq('owner_id',req.user.id).eq('id',req.params.id)
        if (error) throw error
        res.json({closed:true})
    }))

    app.use('/api/accessibility/share', (req,res,next) => {
        if (req.headers.origin === visitorOrigin) {
            res.set({
                'Access-Control-Allow-Origin': visitorOrigin,
                'Access-Control-Allow-Methods': 'POST, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Vary': 'Origin'
            })
        }
        if (req.method === 'OPTIONS') return res.sendStatus(204)
        next()
    })
    app.use('/api/accessibility/share', rateLimit({windowMs:60_000, limit:40}))
    app.post('/api/accessibility/share/info', route(async (req,res) => {
        const writer = req.body?.writer
        if (!validWriter(writer)) return res.status(404).json({error:'Invalid sharing link.'})
        const {data,error} = await supabase.from('accessibility_rooms').select('title,kind')
            .eq('writer_hash',hash(writer)).gt('expires_at',new Date().toISOString()).maybeSingle()
        if (error) throw error
        if (!data) return res.status(404).json({error:'This sharing link has expired.'})
        res.json({title:data.title,kind:data.kind,action:roomKinds[data.kind].action})
    }))
    app.post('/api/accessibility/share/send', route(async (req,res) => {
        const {writer,message} = req.body ?? {}
        if (!validWriter(writer) || typeof message !== 'string' || message.length > 240) {
            return res.status(400).json({error:'Invalid request.'})
        }
        const {data,error} = await supabase.rpc('send_accessibility_event', {
            capability_hash:hash(writer),event_text:message.trim()
        })
        if (error) throw error
        if (!data) return res.status(409).json({error:'Wait before sending again, or check that this link is still active.'})
        res.json({sent:true})
    }))

}
