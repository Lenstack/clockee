/**
 * Integration Test Page
 * 
 * Tests all integrated services (Auth, Organizations, Dashboard)
 * Delete this file after testing is complete.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';

// Auth hooks
import { useMe, useSignOut, useAuthStatus } from '@/hooks/use-auth';
import { authStore } from '@/stores/auth.store';

// Organizations hooks
import { 
  useOrganizationsList, 
  useCreateOrganization,
  useSwitchOrganization,
} from '@/hooks/use-organizations';

// Dashboard hooks
import {
  useDashboardStats,
  useAgents,
  useConversations,
  useRecentActivity,
} from '@/hooks/use-dashboard';

export default function IntegrationTestPage() {
  const [newOrgName, setNewOrgName] = useState('');
  
  // Auth
  const { data: user, isLoading: authLoading } = useMe();
  const { isAuthenticated } = useAuthStatus();
  const signOut = useSignOut();
  
  // Organizations
  const { data: orgs, isLoading: orgsLoading } = useOrganizationsList();
  const createOrg = useCreateOrganization();
  const switchOrg = useSwitchOrganization();
  
  // Dashboard
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: agents, isLoading: agentsLoading } = useAgents();
  const { data: conversations, isLoading: convsLoading } = useConversations();
  const { data: activity, isLoading: activityLoading } = useRecentActivity();

  const handleCreateOrg = () => {
    if (newOrgName.trim()) {
      createOrg.mutate({ name: newOrgName, slug: newOrgName.toLowerCase().replace(/\s+/g, '-') });
      setNewOrgName('');
    }
  };

  const handleSwitchOrg = (orgId: string) => {
    switchOrg.mutate(orgId);
  };

  const currentOrg = authStore.getState().currentOrg;

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto p-8">
        <Card>
          <CardHeader>
            <CardTitle>Not Authenticated</CardTitle>
            <CardDescription>Please sign in to test integration</CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/auth/sign-in">
              <Button>Go to Sign In</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-8 space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Integration Test Page</h1>
          <p className="text-muted-foreground">Testing Auth + Organizations + Dashboard</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.location.reload()}>
            Refresh
          </Button>
          <Button variant="destructive" onClick={() => signOut.mutate()}>
            Sign Out
          </Button>
        </div>
      </div>

      {/* Auth Status */}
      <Card>
        <CardHeader>
          <CardTitle>🔐 Authentication Status</CardTitle>
          <CardDescription>Current user information</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {authLoading ? (
            <p>Loading...</p>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="font-medium">{user?.email}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Name</p>
                <p className="font-medium">{user?.name || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Email Verified</p>
                <p className="font-medium">{user?.emailVerified ? '✅ Yes' : '❌ No'}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">2FA Enabled</p>
                <p className="font-medium">{user?.twoFactorEnabled ? '✅ Yes' : '❌ No'}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Organizations */}
      <Card>
        <CardHeader>
          <CardTitle>🏢 Organizations</CardTitle>
          <CardDescription>Manage and switch organizations</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {orgsLoading ? (
            <p>Loading organizations...</p>
          ) : (
            <>
              <div className="flex gap-2">
                <Input
                  placeholder="New organization name"
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                />
                <Button 
                  onClick={handleCreateOrg}
                  disabled={createOrg.isPending || !newOrgName.trim()}
                >
                  {createOrg.isPending ? 'Creating...' : 'Create Org'}
                </Button>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Your Organizations:</p>
                {orgs?.map(org => (
                  <div
                    key={org.id}
                    className="flex justify-between items-center p-3 border rounded"
                  >
                    <div>
                      <p className="font-medium">{org.name}</p>
                      <p className="text-xs text-muted-foreground">Role: {org.role}</p>
                      {currentOrg?.id === org.id && (
                        <p className="text-xs text-green-600">● Current</p>
                      )}
                    </div>
                    <Button
                      variant={currentOrg?.id === org.id ? 'default' : 'outline'}
                      onClick={() => handleSwitchOrg(org.id)}
                      disabled={switchOrg.isPending}
                    >
                      {switchOrg.isPending ? 'Switching...' : 'Switch'}
                    </Button>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Dashboard Stats */}
      <Card>
        <CardHeader>
          <CardTitle>📊 Dashboard Statistics</CardTitle>
          <CardDescription>Real-time metrics from backend</CardDescription>
        </CardHeader>
        <CardContent>
          {statsLoading ? (
            <p>Loading stats...</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="p-4 border rounded">
                <p className="text-sm text-muted-foreground">Total Agents</p>
                <p className="text-2xl font-bold">{stats?.totalAgents || 0}</p>
              </div>
              <div className="p-4 border rounded">
                <p className="text-sm text-muted-foreground">Active Conversations</p>
                <p className="text-2xl font-bold">{stats?.activeConversations || 0}</p>
              </div>
              <div className="p-4 border rounded">
                <p className="text-sm text-muted-foreground">Today's Appointments</p>
                <p className="text-2xl font-bold">{stats?.todayAppointments || 0}</p>
              </div>
              <div className="p-4 border rounded">
                <p className="text-sm text-muted-foreground">Unread Messages</p>
                <p className="text-2xl font-bold">{stats?.unreadMessages || 0}</p>
              </div>
              <div className="p-4 border rounded">
                <p className="text-sm text-muted-foreground">Pending Tasks</p>
                <p className="text-2xl font-bold">{stats?.pendingTasks || 0}</p>
              </div>
              <div className="p-4 border rounded">
                <p className="text-sm text-muted-foreground">Revenue</p>
                <p className="text-2xl font-bold">${stats?.revenue?.toFixed(2) || '0.00'}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Agents */}
      <Card>
        <CardHeader>
          <CardTitle>🤖 Agents</CardTitle>
          <CardDescription>Your AI agents</CardDescription>
        </CardHeader>
        <CardContent>
          {agentsLoading ? (
            <p>Loading agents...</p>
          ) : (
            <div className="space-y-2">
              {agents?.map(agent => (
                <div key={agent.id} className="flex justify-between items-center p-3 border rounded">
                  <div>
                    <p className="font-medium">{agent.name}</p>
                    <p className="text-xs text-muted-foreground">{agent.description}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs ${
                    agent.status === 'active' ? 'bg-green-100 text-green-800' :
                    agent.status === 'inactive' ? 'bg-gray-100 text-gray-800' :
                    'bg-yellow-100 text-yellow-800'
                  }`}>
                    {agent.status}
                  </span>
                </div>
              ))}
              {(!agents || agents.length === 0) && (
                <p className="text-sm text-muted-foreground">No agents found</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Conversations */}
      <Card>
        <CardHeader>
          <CardTitle>💬 Recent Conversations</CardTitle>
          <CardDescription>Last 5 conversations</CardDescription>
        </CardHeader>
        <CardContent>
          {convsLoading ? (
            <p>Loading conversations...</p>
          ) : (
            <div className="space-y-2">
              {conversations?.slice(0, 5).map(conv => (
                <div key={conv.id} className="p-3 border rounded">
                  <div className="flex justify-between">
                    <p className="font-medium">Conversation {conv.id.slice(0, 8)}...</p>
                    {conv.unreadCount > 0 && (
                      <span className="px-2 py-1 rounded-full bg-blue-500 text-white text-xs">
                        {conv.unreadCount} new
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {conv.lastMessage?.slice(0, 50) || 'No messages yet'}
                  </p>
                </div>
              ))}
              {(!conversations || conversations.length === 0) && (
                <p className="text-sm text-muted-foreground">No conversations found</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle>📜 Recent Activity</CardTitle>
          <CardDescription>Last 10 activities</CardDescription>
        </CardHeader>
        <CardContent>
          {activityLoading ? (
            <p>Loading activity...</p>
          ) : (
            <div className="space-y-2">
              {activity?.slice(0, 10).map(item => (
                <div key={item.id} className="p-3 border rounded">
                  <div className="flex justify-between">
                    <p className="font-medium">{item.title}</p>
                    <span className="text-xs text-muted-foreground">
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-xs text-muted-foreground">{item.description}</p>
                  )}
                  <span className="text-xs text-blue-600 capitalize">{item.type}</span>
                </div>
              ))}
              {(!activity || activity.length === 0) && (
                <p className="text-sm text-muted-foreground">No recent activity</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Test Summary */}
      <Card>
        <CardHeader>
          <CardTitle>✅ Integration Test Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2">
              {user ? '✅' : '⏳'} Authentication: {user ? 'Working' : 'Loading...'}
            </li>
            <li className="flex items-center gap-2">
              {orgs ? '✅' : '⏳'} Organizations: {orgs ? `${orgs.length} orgs loaded` : 'Loading...'}
            </li>
            <li className="flex items-center gap-2">
              {stats ? '✅' : '⏳'} Dashboard Stats: {stats ? 'Working' : 'Loading...'}
            </li>
            <li className="flex items-center gap-2">
              {agents !== undefined ? '✅' : '⏳'} Agents: {agents ? `${agents.length} agents loaded` : 'No agents'}
            </li>
            <li className="flex items-center gap-2">
              {conversations !== undefined ? '✅' : '⏳'} Conversations: {conversations ? `${conversations.length} conversations` : 'None'}
            </li>
            <li className="flex items-center gap-2">
              {activity !== undefined ? '✅' : '⏳'} Activity Feed: {activity ? `${activity.length} items` : 'None'}
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
