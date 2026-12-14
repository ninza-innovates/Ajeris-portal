'use client'

import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { 
  useStudy, 
  useStudyAuditLog, 
  useStudyFiles,
  useReassignStudy,
  useMarkStudyCritical,
  useAddStudyNote
} from '@/lib/api/hooks/use-studies'
import { useRadiologists } from '@/lib/api/hooks/use-radiologists'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { toast } from '@/components/ui/use-toast'
import { format } from 'date-fns'
import {
  formatAge,
  formatDateOfBirth,
  formatPatientName,
  organizationNameFrom,
  personNameFrom,
  recordText,
} from '@/lib/studies/study-record'
import { 
  ArrowLeft, 
  FileText, 
  User, 
  Building, 
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle,
  UserCheck,
  MessageSquare,
  Download,
  Eye,
  FileImage,
  Loader2,
  Play,
  MonitorSpeaker,
  Shield,
  Activity,
  Stethoscope,
  Image as ImageIcon
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'

export default function StudyDetailPage() {
  const params = useParams()
  const router = useRouter()
  const studyId = params.id as string
  const [isReassignDialogOpen, setIsReassignDialogOpen] = useState(false)
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false)
  const [selectedRadiologistId, setSelectedRadiologistId] = useState('')
  const [reassignReason, setReassignReason] = useState('')
  const [showPrivacyControls, setShowPrivacyControls] = useState(false)

  // Fetch study data
  const { data: studyResponse, isLoading } = useStudy(studyId)
  const { data: auditLogResponse } = useStudyAuditLog(studyId)
  const { data: filesResponse } = useStudyFiles(studyId)
  const { data: radiologistsResponse } = useRadiologists()
  
  // Mutations
  const reassignStudy = useReassignStudy(studyId)
  const markStudyCritical = useMarkStudyCritical(studyId)
  const addStudyNote = useAddStudyNote(studyId)

  const study = studyResponse?.data
  const auditLog = auditLogResponse?.data || []
  const files = filesResponse?.data || []
  const radiologists = radiologistsResponse?.data || []

  const handleGenerateReport = async () => {
    try {
      // Mock report generation - in real app would call API
      toast({
        title: 'Report Generation Started',
        description: 'Radiologist report is being generated...',
      })
      setIsReportDialogOpen(false)
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to generate report',
        variant: 'destructive',
      })
    }
  }

  const handleDownloadImages = async () => {
    try {
      // Mock download - in real app would call API
      toast({
        title: 'Download Started',
        description: 'DICOM images are being prepared for download...',
      })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to download images',
        variant: 'destructive',
      })
    }
  }

  const handleViewInPACS = () => {
    // Mock PACS viewer - in real app would open PACS interface
    toast({
      title: 'Opening PACS Viewer',
      description: 'Launching external PACS viewer...',
    })
  }

  const handleReassign = async () => {
    if (!selectedRadiologistId) {
      toast({
        title: 'Error',
        description: 'Please select a radiologist',
        variant: 'destructive',
      })
      return
    }

    try {
      await reassignStudy.mutateAsync({
        radiologistId: selectedRadiologistId,
        reason: reassignReason
      })
      setIsReassignDialogOpen(false)
      setSelectedRadiologistId('')
      setReassignReason('')
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to reassign study',
        variant: 'destructive',
      })
    }
  }

  const handleMarkPriority = async () => {
    try {
      await markStudyCritical.mutateAsync()
      toast({
        title: 'Success',
        description: 'Study marked as priority',
      })
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to mark study as priority',
        variant: 'destructive',
      })
    }
  }


  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-8 w-8" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-[600px]" />
      </div>
    )
  }

  if (!study) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <FileText className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="text-lg font-semibold mb-2">Study not found</h3>
        <p className="text-muted-foreground mb-6">The requested study could not be found or you don&apos;t have permission to view it.</p>
        <Button
          variant="outline"
          onClick={() => router.push('/studies')}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Studies
        </Button>
      </div>
    )
  }

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return <Badge className="bg-green-100 text-green-800 border-green-200">Completed</Badge>
      case 'in review':
      case 'in_progress':
        return <Badge className="bg-blue-100 text-blue-800 border-blue-200">In Review</Badge>
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">Pending</Badge>
      case 'error':
        return <Badge variant="destructive">Error</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  const getPriorityBadge = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case 'stat':
        return <Badge variant="destructive">STAT</Badge>
      case 'urgent':
        return <Badge className="bg-orange-100 text-orange-800 border-orange-200">Urgent</Badge>
      case 'routine':
        return <Badge className="bg-gray-100 text-gray-800 border-gray-200">Routine</Badge>
      default:
        return <Badge variant="outline">{priority}</Badge>
    }
  }

  const getModalityColor = (modality: string) => {
    const colors: Record<string, string> = {
      'CT': 'bg-blue-100 text-blue-800 border-blue-200',
      'MRI': 'bg-purple-100 text-purple-800 border-purple-200',
      'X-RAY': 'bg-green-100 text-green-800 border-green-200',
      'US': 'bg-teal-100 text-teal-800 border-teal-200',
      'NM': 'bg-yellow-100 text-yellow-800 border-yellow-200',
      'PET': 'bg-red-100 text-red-800 border-red-200',
    }
    return colors[modality] || 'bg-gray-100 text-gray-800 border-gray-200'
  }

  const rawStudy = study as unknown as Record<string, unknown>
  const dateOfBirth = recordText(rawStudy, 'dateOfBirth', 'dob')
  const reportText = recordText(rawStudy, 'reportContent', 'reportText', 'report')
  const clinicalHistory = recordText(rawStudy, 'clinicalHistory', 'indication')

  const mockStudy = {
    ...study,
    accessionNumber: study.accession || study.id,
    patientName: formatPatientName(study.patientName) || 'Unknown patient',
    mrn: study.mrn || '—',
    patientId: recordText(rawStudy, 'patientId') || '—',
    dateOfBirth: formatDateOfBirth(dateOfBirth) || '—',
    age: formatAge(dateOfBirth) || '—',
    gender: recordText(rawStudy, 'gender', 'sex') || '—',
    studyDate: study.studyDate || study.createdAt,
    bodyPart: study.bodyPart || '—',
    description: study.studyDescription || [study.modality, study.bodyPart].filter(Boolean).join(' ') || '—',
    referringPhysician: personNameFrom(rawStudy.referringPhysician) || '—',
    technologist: recordText(rawStudy, 'technologist') || '—',
    studyInstance: recordText(rawStudy, 'studyInstanceUid', 'studyInstanceUID') || '—',
    seriesCount: recordText(rawStudy, 'seriesCount') || '—',
    imageCount: study.imageCount ?? '—',
    studySize: recordText(rawStudy, 'studySize') || '—',
    acquisitionTime: recordText(rawStudy, 'acquisitionTime') || '—',
    institutionName: organizationNameFrom(study) || '—',
    clinicalHistory: clinicalHistory || 'No clinical history on file.',
    reportStatus: recordText(rawStudy, 'reportStatus') || 'No report',
    reportContent: reportText,
    assignee: recordText(rawStudy, 'assignedRadiologistName', 'radiologist') || personNameFrom(rawStudy.assignedRadiologist),
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/studies')}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-2xl font-semibold">{mockStudy.accessionNumber}</h1>
                <Badge className={getModalityColor(mockStudy.modality)}>
                  {mockStudy.modality}
                </Badge>
                {getStatusBadge(mockStudy.status)}
              </div>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <User className="h-4 w-4" />
                  {mockStudy.patientName}
                </div>
                <div className="flex items-center gap-1">
                  <FileText className="h-4 w-4" />
                  MRN: {mockStudy.mrn}
                </div>
                <div className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {mockStudy.studyDate && !Number.isNaN(new Date(mockStudy.studyDate).getTime())
                    ? format(new Date(mockStudy.studyDate), 'MMM d, yyyy')
                    : '—'}
                </div>
                {getPriorityBadge(mockStudy.priority)}
              </div>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReassignDialogOpen(true)}
            >
              <UserCheck className="mr-2 h-4 w-4" />
              Assign to Radiologist
            </Button>
            {mockStudy.priority !== 'STAT' && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkPriority}
                disabled={markStudyCritical.isPending}
              >
                <AlertTriangle className="mr-2 h-4 w-4" />
                Mark as Priority
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReportDialogOpen(true)}
            >
              <FileText className="mr-2 h-4 w-4" />
              Generate Report
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadImages}
            >
              <Download className="mr-2 h-4 w-4" />
              Download Images
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleViewInPACS}
            >
              <MonitorSpeaker className="mr-2 h-4 w-4" />
              View in PACS
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPrivacyControls(!showPrivacyControls)}
            >
              <Shield className="mr-2 h-4 w-4" />
              Privacy
            </Button>
          </div>
        </div>
        
        {/* Privacy Controls */}
        {showPrivacyControls && (
          <Card className="mt-4 border-amber-200 bg-amber-50">
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 mb-2">
                <Shield className="h-4 w-4 text-amber-600" />
                <span className="font-medium text-amber-800">Patient Privacy Controls</span>
              </div>
              <p className="text-sm text-amber-700 mb-3">
                This study contains protected health information (PHI). Access is logged for HIPAA compliance.
              </p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline">
                  Request Access Extension
                </Button>
                <Button size="sm" variant="outline">
                  Log PHI Access
                </Button>
                <Button size="sm" variant="outline">
                  View Audit Trail
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Study Viewer Area */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* DICOM Viewer Placeholder */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5" />
                DICOM Viewer
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="aspect-video bg-black rounded-lg flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-gray-900 to-black" />
                <div className="relative z-10 text-center text-white">
                  <ImageIcon className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">DICOM Viewer Integration</p>
                  <p className="text-sm opacity-75 mb-4">Click to load study images</p>
                  <Button 
                    variant="secondary" 
                    size="sm"
                    onClick={() => toast({ title: 'Loading DICOM Viewer', description: 'Initializing medical image viewer...' })}
                  >
                    <Play className="mr-2 h-4 w-4" />
                    Load Images
                  </Button>
                </div>
                {/* Mock viewer overlay */}
                <div className="absolute top-4 left-4 z-20 flex gap-2">
                  <Badge variant="outline" className="bg-black/50 text-white border-white/20">
                    Series 1/4
                  </Badge>
                  <Badge variant="outline" className="bg-black/50 text-white border-white/20">
                    Image 45/125
                  </Badge>
                </div>
                <div className="absolute top-4 right-4 z-20 flex gap-1">
                  <Button size="sm" variant="ghost" className="text-white hover:bg-white/20">
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" className="text-white hover:bg-white/20">
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        
        {/* Quick Stats */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Study Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm font-medium">Series Count</span>
                <span className="text-sm">{mockStudy.seriesCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Image Count</span>
                <span className="text-sm">{mockStudy.imageCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Study Size</span>
                <span className="text-sm">{mockStudy.studySize}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Body Part</span>
                <span className="text-sm">{mockStudy.bodyPart}</span>
              </div>
              <Separator />
              <div className="flex justify-between">
                <span className="text-sm font-medium">Acquisition Time</span>
                <span className="text-sm font-mono">{mockStudy.acquisitionTime}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm font-medium">Institution</span>
                <span className="text-sm">{mockStudy.institutionName}</span>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Assignment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <span className="text-sm font-medium text-muted-foreground">Assigned Radiologist</span>
                <div className="flex items-center gap-2 mt-1">
                  <Stethoscope className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{mockStudy.assignedRadiologistName || 'Unassigned'}</span>
                </div>
              </div>
              <div>
                <span className="text-sm font-medium text-muted-foreground">Referring Physician</span>
                <div className="flex items-center gap-2 mt-1">
                  <User className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{mockStudy.referringPhysician}</span>
                </div>
              </div>
              <div>
                <span className="text-sm font-medium text-muted-foreground">Technologist</span>
                <div className="flex items-center gap-2 mt-1">
                  <Activity className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{mockStudy.technologist}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="images">Images</TabsTrigger>
          <TabsTrigger value="report">Report</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="files">Files</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Study Details */}
            <Card>
              <CardHeader>
                <CardTitle>Study Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Accession Number</p>
                    <p className="mt-1 font-mono text-sm">{mockStudy.accessionNumber}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Study Instance UID</p>
                    <p className="mt-1 font-mono text-xs break-all">{mockStudy.studyInstance}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Study Date</p>
                    <p className="mt-1 text-sm">
                      {mockStudy.studyDate && !Number.isNaN(new Date(mockStudy.studyDate).getTime())
                        ? format(new Date(mockStudy.studyDate), 'MMM d, yyyy')
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Study Time</p>
                    <p className="mt-1 text-sm font-mono">{mockStudy.acquisitionTime}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Modality</p>
                    <Badge className={getModalityColor(mockStudy.modality)} variant="outline">
                      {mockStudy.modality}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Body Part</p>
                    <p className="mt-1 text-sm">{mockStudy.bodyPart}</p>
                  </div>
                </div>
                <Separator />
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">Study Description</p>
                  <p className="text-sm">{mockStudy.description}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">Clinical History</p>
                  <p className="text-sm text-muted-foreground">{mockStudy.clinicalHistory}</p>
                </div>
              </CardContent>
            </Card>

            {/* Patient Information */}
            <Card>
              <CardHeader>
                <CardTitle>Patient Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Patient Name</p>
                    <p className="mt-1 font-medium">{mockStudy.patientName}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">MRN</p>
                    <p className="mt-1 font-mono text-sm">{mockStudy.mrn}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Date of Birth</p>
                    <p className="mt-1 text-sm">{mockStudy.dateOfBirth}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Age</p>
                    <p className="mt-1 text-sm">{mockStudy.age}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Gender</p>
                    <p className="mt-1 text-sm">{mockStudy.gender}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Patient ID</p>
                    <p className="mt-1 font-mono text-sm">{mockStudy.patientId}</p>
                  </div>
                </div>
                <Separator />
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">Referring Physician</p>
                  <div className="flex items-center gap-2">
                    <Stethoscope className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{mockStudy.referringPhysician}</span>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground mb-2">Institution</p>
                  <div className="flex items-center gap-2">
                    <Building className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">{mockStudy.institutionName}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="images" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>DICOM Images</CardTitle>
              <CardDescription>Study series and images with thumbnails</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {typeof mockStudy.imageCount === 'number'
                  ? `${mockStudy.imageCount} images on this study.`
                  : 'Image series are not available for this study.'}
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="report" className="mt-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Radiologist Report</CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                        {mockStudy.reportStatus}
                      </Badge>
                      <Button size="sm" variant="outline">
                        <FileText className="h-4 w-4 mr-2" />
                        Edit Report
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-medium mb-2">Clinical Indication</h4>
                      <p className="text-sm text-muted-foreground border-l-4 border-blue-200 pl-4">
                        {mockStudy.clinicalHistory}
                      </p>
                    </div>
                    
                    <div>
                      <h4 className="font-medium mb-2">Report</h4>
                      {mockStudy.reportContent ? (
                        <p className="text-sm whitespace-pre-wrap">{mockStudy.reportContent}</p>
                      ) : (
                        <p className="text-sm text-muted-foreground">No report has been filed for this study.</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
            
            <div>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Report Status</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm">{mockStudy.reportStatus}</p>
                  
                  <Separator />
                  
                  <div className="space-y-3">
                    <Button className="w-full" size="sm">
                      <FileText className="h-4 w-4 mr-2" />
                      Finalize Report
                    </Button>
                    <Button variant="outline" className="w-full" size="sm">
                      Request Peer Review
                    </Button>
                    <Button variant="outline" className="w-full" size="sm">
                      Save as Template
                    </Button>
                  </div>
                  
                  <Separator />
                  
                  <div>
                    <p className="text-sm font-medium text-muted-foreground mb-2">Report</p>
                    <p className="text-sm text-muted-foreground">
                      {mockStudy.reportContent ? 'A report is on file for this study.' : 'No report has been filed for this study.'}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Study Workflow History</CardTitle>
              <CardDescription>Complete timeline of study workflow and assignments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Workflow Timeline */}
                <div className="relative">
                  <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200" />
                  
                  {auditLog.length === 0 ? (
                    <p className="pl-12 text-sm text-muted-foreground">No workflow history for this study.</p>
                  ) : auditLog.map((entry, index) => {
                    const event = entry as {
                      id?: string
                      event?: string
                      action?: string
                      description?: string
                      details?: string
                      user?: string
                      userName?: string
                      performedBy?: string
                      timestamp?: string
                      createdAt?: string
                    }
                    const label = event.event || event.action || 'Update'
                    const user = event.user || event.userName || event.performedBy || 'System'
                    const details = event.details || event.description || ''
                    const time = event.timestamp || event.createdAt
                    const parsed = time ? new Date(time) : null
                    const timeLabel = parsed && !Number.isNaN(parsed.getTime())
                      ? format(parsed, 'MMM d, HH:mm')
                      : '—'
                    return (
                    <div key={event.id || index} className="relative flex items-start gap-4 pb-6">
                      <div className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 bg-gray-100 border-gray-300">
                        <Clock className="h-4 w-4 text-gray-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-sm">{label}</h4>
                          <span className="text-xs text-muted-foreground">{timeLabel}</span>
                        </div>
                        {details ? <p className="text-sm text-muted-foreground mt-1">{details}</p> : null}
                        <p className="text-xs text-muted-foreground mt-1">By: {user}</p>
                      </div>
                    </div>
                    )
                  })}
                </div>
                
                <Separator />
                <div>
                  <h4 className="font-medium mb-4">Assignment</h4>
                  {mockStudy.assignee ? (
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <UserCheck className="h-4 w-4 text-green-500" />
                        <p className="font-medium text-sm">{mockStudy.assignee}</p>
                      </div>
                      <p className="text-sm">Current assignment</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">This study is unassigned.</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="files" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Associated Files & Documents</CardTitle>
              <CardDescription>DICOM files, reports, and related documentation</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {files.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No files are attached to this study.</p>
                ) : files.map((file) => (
                  <div key={file.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileImage className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium text-sm">{file.filename}</p>
                        <p className="text-xs text-muted-foreground">
                          {file.type} • {file.size} bytes • {format(new Date(file.uploadedAt), 'MMM d, yyyy')}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" aria-label={`View ${file.filename}`}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="sm" aria-label={`Download ${file.filename}`}>
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>


      {/* Reassign Dialog */}
      <Dialog open={isReassignDialogOpen} onOpenChange={setIsReassignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign to Radiologist</DialogTitle>
            <DialogDescription>
              Select a radiologist to assign this study for review
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Select Radiologist</label>
              <Select value={selectedRadiologistId} onValueChange={setSelectedRadiologistId}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Choose a radiologist" />
                </SelectTrigger>
                <SelectContent>
                  {radiologists.map((radiologist) => (
                    <SelectItem key={radiologist.id} value={radiologist.id}>
                      <div className="flex items-center justify-between w-full">
                        <span>{radiologist.firstName} {radiologist.lastName}</span>
                        <Badge variant="outline" className="ml-2">
                          {radiologist.specialties?.[0] || 'General'}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">Assignment Reason</label>
              <Textarea
                value={reassignReason}
                onChange={(e) => setReassignReason(e.target.value)}
                placeholder="Optional: Enter reason for assignment..."
                className="mt-1"
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsReassignDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleReassign}
              disabled={reassignStudy.isPending || !selectedRadiologistId}
            >
              {reassignStudy.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Assigning...
                </>
              ) : (
                'Assign Study'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Generate Report Dialog */}
      <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Generate Report</DialogTitle>
            <DialogDescription>
              Initiate radiologist report generation for this study
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg bg-blue-50">
              <p className="text-sm font-medium text-blue-900 mb-2">Report Generation Options</p>
              <div className="space-y-2 text-sm text-blue-800">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  <span>Preliminary findings will be auto-populated</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  <span>Template based on modality and body part</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  <span>Prior studies will be referenced</span>
                </div>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Report Template</label>
              <Select defaultValue="standard">
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="emergency">Emergency/STAT Template</SelectItem>
                  <SelectItem value="comparison">With Prior Comparison</SelectItem>
                  <SelectItem value="custom">Custom Template</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsReportDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleGenerateReport}>
              <FileText className="mr-2 h-4 w-4" />
              Generate Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}