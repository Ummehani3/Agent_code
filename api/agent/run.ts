import { handleRunAgent, type NodeLikeRequest, type NodeLikeResponse } from '../../server/agentHandler.ts';

export const config = {
  maxDuration: 60,
};

export default async function handler(
  req: NodeLikeRequest,
  res: NodeLikeResponse
): Promise<void> {
  await handleRunAgent(req, res);
}
