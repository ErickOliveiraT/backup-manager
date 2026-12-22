import { Router } from 'express'
import type { Request, Response } from 'express'
import { countEventsByTask, getStatusEvents } from '../services/eventService.js'
import { getTasks } from '../services/taskService.js'
import { getDevices } from '../services/deviceService.js'
import { calculateStatus } from '../services/statusService.js'

const router = Router()

router.get('/', async (_req: Request, res: Response) => {
  const [tasks, devices] = await Promise.all([getTasks(), getDevices()])
  const [events, counts] = await Promise.all([getStatusEvents(tasks), countEventsByTask(tasks)])
  res.json(calculateStatus(events, tasks, devices, counts))
})

export default router
