import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  arrayUnion, 
  onSnapshot, 
  serverTimestamp,
  addDoc,
  getDocs,
  query,
  orderBy,
  deleteDoc,
  where
} from 'firebase/firestore';
import { db, auth } from './firebase';
import { ProcessedItem } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface ConnectedDevice {
  id: string;
  name: string;
  connectedAt: number;
}

export interface CaptureRecord {
  id?: string;
  productId: string;
  image: string; // Base64 data URL
  timestamp: number;
  sessionId: string;
}

export interface SessionData {
  id: string;
  status: 'active' | 'finished';
  connectedDevices: ConnectedDevice[];
  createdAt: any;
  // AI Studio specific fields
  mobileState?: 'connecting' | 'ready' | 'capturing' | 'uploading' | 'error';
  captureCommandId?: string;
  lastCaptureId?: string;
  lastCaptureStatus?: 'success' | 'failed';
}

export class CaptureSessionService {
  /**
   * Generates a unique alphanumeric session ID
   */
  public static generateSessionId(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = 'SESS-';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  /**
   * Generates direct open session links
   */
  public static getSessionLink(sessionId: string): string {
    return `${window.location.origin}${window.location.pathname}?session=${sessionId}`;
  }

  /**
   * Initializes a capture session record in Firestore
   */
  public static async createSession(sessionId: string): Promise<void> {
    const path = `captureSessions/${sessionId}`;
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      await setDoc(sessionRef, {
        id: sessionId,
        status: 'active',
        connectedDevices: [],
        createdAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Failed to create capture session in Firestore:", error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  /**
   * Connects a mobile/tablet/webcam device to an active session
   */
  public static async connectDevice(sessionId: string, deviceName: string, deviceId: string): Promise<void> {
    const path = `captureSessions/${sessionId}`;
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      const sessionSnap = await getDoc(sessionRef);
      
      if (sessionSnap.exists()) {
        const data = sessionSnap.data() as SessionData;
        const exists = data.connectedDevices?.some(d => d.id === deviceId);
        
        if (!exists) {
          const newDevice: ConnectedDevice = {
            id: deviceId,
            name: deviceName,
            connectedAt: Date.now()
          };
          await updateDoc(sessionRef, {
            connectedDevices: arrayUnion(newDevice)
          });
        }
      }
    } catch (error) {
      console.error("Failed to register connected device in Firestore:", error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  /**
   * AI STUDIO: Register the mobile device specifically and update its state
   */
  public static async registerStudioMobile(sessionId: string, deviceId: string): Promise<void> {
    const path = `captureSessions/${sessionId}`;
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      await updateDoc(sessionRef, {
        mobileState: 'ready',
        mobileConnected: true
      });
      // Also register as a general connected device for UI consistency
      await this.connectDevice(sessionId, 'AI Studio Mobile', deviceId);
    } catch (error) {
      console.error("Failed to register studio mobile in Firestore:", error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  /**
   * AI STUDIO: Update mobile state
   */
  public static async updateMobileState(sessionId: string, state: 'connecting' | 'ready' | 'capturing' | 'uploading' | 'error'): Promise<void> {
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      await updateDoc(sessionRef, { mobileState: state });
    } catch (error) {
      console.error("Failed to update mobile state:", error);
    }
  }

  /**
   * AI STUDIO: Send a capture command from desktop
   */
  public static async triggerStudioCapture(sessionId: string, captureCommandId: string): Promise<void> {
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      await updateDoc(sessionRef, { captureCommandId });
    } catch (error) {
      console.error("Failed to trigger capture:", error);
    }
  }

  /**
   * AI STUDIO: Mark capture as successful with the uploaded Image ID from the local backend
   */
  public static async confirmStudioCaptureSuccess(sessionId: string, imageId: string): Promise<void> {
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      await updateDoc(sessionRef, { 
        lastCaptureId: imageId,
        lastCaptureStatus: 'success',
        mobileState: 'ready'
      });
    } catch (error) {
      console.error("Failed to confirm capture success:", error);
    }
  }

  /**
   * AI STUDIO: Mark capture as failed
   */
  public static async confirmStudioCaptureFailure(sessionId: string): Promise<void> {
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      await updateDoc(sessionRef, { 
        lastCaptureStatus: 'failed',
        mobileState: 'error'
      });
    } catch (error) {
      console.error("Failed to confirm capture failure:", error);
    }
  }

  /**
   * Disconnects/removes a specific device from the session's active connected list
   */
  public static async disconnectDevice(sessionId: string, deviceId: string): Promise<void> {
    const path = `captureSessions/${sessionId}`;
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      const sessionSnap = await getDoc(sessionRef);
      if (sessionSnap.exists()) {
        const data = sessionSnap.data() as SessionData;
        const updatedDevices = (data.connectedDevices || []).filter(d => d.id !== deviceId);
        await updateDoc(sessionRef, {
          connectedDevices: updatedDevices
        });
      }
    } catch (error) {
      console.error("Failed to disconnect/remove device:", error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  /**
   * Disconnects a device or closes session sync
   */
  public static async finishSession(sessionId: string): Promise<void> {
    const path = `captureSessions/${sessionId}`;
    try {
      const sessionRef = doc(db, 'captureSessions', sessionId);
      await updateDoc(sessionRef, {
         status: 'finished'
      });
    } catch (error) {
      console.error("Failed to finish capture session in Firestore:", error);
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  /**
   * Pushes a new captured Product ID and clean photo pair to the Firestore captures subcollection
   */
  public static async addCaptureRecord(sessionId: string, productId: string, imageBase64: string): Promise<void> {
    const estimatedSizeKB = Math.round((imageBase64.length * 3) / 4 / 1024);
    if (estimatedSizeKB > 900) {
      throw new Error(`Image too large for sync (${estimatedSizeKB}KB). Maximum is 900KB. Please retake the photo.`);
    }

    const pathForWrite = `captureSessions/${sessionId}/captures`;
    try {
      const capturesColRef = collection(db, 'captureSessions', sessionId, 'captures');
      const record: Omit<CaptureRecord, 'id'> = {
        productId,
        image: imageBase64,
        timestamp: Date.now(),
        sessionId
      };
      await addDoc(capturesColRef, record);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, pathForWrite);
    }
  }

  /**
   * Establishes a real-time snapshot subscription to Session metadata
   */
  public static subscribeToSession(sessionId: string, callback: (session: SessionData | null) => void): () => void {
    const sessionRef = doc(db, 'captureSessions', sessionId);
    const pathForOnSnapshot = `captureSessions/${sessionId}`;
    return onSnapshot(sessionRef, (snap) => {
      if (snap.exists()) {
        callback(snap.data() as SessionData);
      } else {
        callback(null);
      }
    }, (err) => {
      console.error("Error subscribing to session changes:", err);
      handleFirestoreError(err, OperationType.GET, pathForOnSnapshot);
    });
  }

  /**
   * Establishes a real-time subscription to the subcollection of captured records
   */
  public static subscribeToCaptures(sessionId: string, callback: (records: CaptureRecord[]) => void): () => void {
    const capturesColRef = collection(db, 'captureSessions', sessionId, 'captures');
    const pathForOnSnapshot = `captureSessions/${sessionId}/captures`;
    return onSnapshot(capturesColRef, (snap) => {
      const records: CaptureRecord[] = [];
      snap.forEach((docSnap) => {
        records.push({
          id: docSnap.id,
          ...docSnap.data()
        } as CaptureRecord);
      });
      // Sort captures chronologically
      records.sort((a, b) => a.timestamp - b.timestamp);
      callback(records);
    }, (err) => {
      console.error("Error subscribing to captures subcollection:", err);
      handleFirestoreError(err, OperationType.LIST, pathForOnSnapshot);
    });
  }

  /**
   * Performs an exhaustive fetch of all captures associated with a session
   */
  public static async getCaptures(sessionId: string): Promise<CaptureRecord[]> {
    const pathForGetDocs = `captureSessions/${sessionId}/captures`;
    try {
      const capturesColRef = collection(db, 'captureSessions', sessionId, 'captures');
      const q = query(capturesColRef, orderBy('timestamp', 'asc'));
      const snap = await getDocs(q);
      const records: CaptureRecord[] = [];
      snap.forEach((docSnap) => {
        records.push({
          id: docSnap.id,
          ...docSnap.data()
        } as CaptureRecord);
      });
      return records;
    } catch (error) {
      console.error("Failed to fetch captures via direct Query:", error);
      handleFirestoreError(error, OperationType.GET, pathForGetDocs);
    }
  }

  /**
   * Saves a processed item to the global 'processedItems' collection in Firestore
   */
  public static async saveProcessedItem(userEmail: string, item: ProcessedItem): Promise<void> {
    const cleanEmail = userEmail.replace(/[^a-zA-Z0-9_]/g, '_');
    const cleanItemId = item.id ? item.id.replace(/[^a-zA-Z0-9_]/g, '_') : 'item_' + Math.floor(Math.random() * 100000);
    const docId = `${cleanEmail}_${cleanItemId}`;
    const docRef = doc(db, 'processedItems', docId);
    try {
      // CRITICAL: Never store base64 image data in Firestore (1MB document limit)
      // Store a reference to the capture session/id instead so images can be re-fetched
      const { originalImageUrl, processedImageUrl, ...itemWithoutImages } = item;

      // Safely serialize to eliminate undefined fields that break Firestore
      const docData = JSON.parse(JSON.stringify({
        ...itemWithoutImages,
        // Store only whether images exist, not the actual data
        hasOriginalImage: !!originalImageUrl && originalImageUrl.length > 100,
        hasProcessedImage: !!processedImageUrl && processedImageUrl.length > 100,
        // Store the captureId so we can re-fetch from captureSessions subcollection on load
        captureSessionRef: item.captureId || null,
        userEmail,
        updatedAt: Date.now()
      }));

      await setDoc(docRef, docData);
    } catch (error) {
      console.error("Failed to save processed item into Firestore:", error);
      handleFirestoreError(error, OperationType.WRITE, `processedItems/${docId}`);
    }
  }

  /**
   * Fetches all processed items for a given user from the 'processedItems' collection
   */
  public static async getProcessedItems(userEmail: string): Promise<ProcessedItem[]> {
    try {
      const colRef = collection(db, 'processedItems');
      // Use server-side filter, not in-memory filter
      const q = query(colRef, where('userEmail', '==', userEmail));
      const snap = await getDocs(q);
      const items: ProcessedItem[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const { userEmail: _, updatedAt: __, hasOriginalImage, hasProcessedImage, captureSessionRef, ...item } = data;
        // Items that have been processed (bgStatus = 'Complete') keep their state
        // Items still pending will show a "re-capture needed" state if image is missing
        items.push({
          ...item,
          originalImageUrl: '', // Will be re-loaded from capture session if needed
          processedImageUrl: '',
        } as ProcessedItem);
      });
      return items;
    } catch (error) {
      console.error('Failed to fetch processed items:', error);
      handleFirestoreError(error, OperationType.GET, 'processedItems');
    }
  }

  /**
   * Removes a processed item from the global 'processedItems' collection
   */
  public static async deleteProcessedItem(userEmail: string, itemId: string): Promise<void> {
    const cleanEmail = userEmail.replace(/[^a-zA-Z0-9_]/g, '_');
    const cleanItemId = itemId ? itemId.replace(/[^a-zA-Z0-9_]/g, '_') : '';
    const docId = `${cleanEmail}_${cleanItemId}`;
    const docRef = doc(db, 'processedItems', docId);
    try {
      await deleteDoc(docRef);
    } catch (error) {
      console.error("Failed to delete processed item in Firestore:", error);
      handleFirestoreError(error, OperationType.DELETE, `processedItems/${docId}`);
    }
  }

  /**
   * Clears all processed items for a user
   */
  public static async clearAllProcessedItems(userEmail: string): Promise<void> {
    try {
      const colRef = collection(db, 'processedItems');
      const q = query(colRef, where('userEmail', '==', userEmail));
      const snap = await getDocs(q);
      const promises: Promise<void>[] = [];
      snap.forEach((docSnap) => {
        promises.push(deleteDoc(docSnap.ref));
      });
      await Promise.all(promises);
    } catch (error) {
      console.error("Failed to clear processed items in Firestore:", error);
      handleFirestoreError(error, OperationType.DELETE, 'processedItems');
    }
  }
}
