import { handleHealthCheck, type NodeLikeRequest, type NodeLikeResponse } from '../server/agentHandler.ts';

export default function handler(req: NodeLikeRequest, res: NodeLikeResponse): void {
  handleHealthCheck(req, res);
}
