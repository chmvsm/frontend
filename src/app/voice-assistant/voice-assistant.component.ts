import { Component, OnInit, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface Hospital {
  id: string;
  name: string;
  address: string;
  doctors: Doctor[];
}

interface Doctor {
  id: string;
  name: string;
  specialization: string;
  available: boolean;
  availableSlots: string[];
}

interface Booking {
  id: string;
  hospitalId: string;
  hospitalName: string;
  doctorId: string;
  doctorName: string;
  slot: string;
  date: string;
  patientName: string;
}

@Component({
  selector: 'app-voice-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './voice-assistant.component.html',
  styleUrl: './voice-assistant.component.css'
})
export class VoiceAssistantComponent implements OnInit, OnDestroy {
  protected readonly isListening = signal(false);
  protected readonly transcript = signal('');
  protected readonly isSpeaking = signal(false);
  protected readonly bookings = signal<Booking[]>([]);
  protected readonly currentHospital = signal<Hospital | null>(null);
  protected readonly availableDoctors = signal<Doctor[]>([]);
  protected readonly conversation = signal<{ role: 'user' | 'assistant'; text: string }[]>([]);
  protected readonly speechSupported = signal(true);
  protected readonly errorMessage = signal('');
  protected readonly textInput = signal('');
  protected readonly showTextInput = signal(false);

  private recognition: any;
  private synth!: SpeechSynthesis;
  private hospitals: Hospital[] = [
    {
      id: 'h1',
      name: 'City General Hospital',
      address: '123 Main Street, City',
      doctors: [
        {
          id: 'd1',
          name: 'Dr. Sarah Johnson',
          specialization: 'Cardiologist',
          available: true,
          availableSlots: ['09:00 AM', '10:00 AM', '02:00 PM', '03:00 PM']
        },
        {
          id: 'd2',
          name: 'Dr. Michael Chen',
          specialization: 'Neurologist',
          available: true,
          availableSlots: ['11:00 AM', '01:00 PM', '04:00 PM']
        },
        {
          id: 'd3',
          name: 'Dr. Emily Davis',
          specialization: 'Pediatrician',
          available: true,
          availableSlots: ['09:30 AM', '10:30 AM', '02:30 PM']
        }
      ]
    },
    {
      id: 'h2',
      name: 'Metro Medical Center',
      address: '456 Oak Avenue, Metro',
      doctors: [
        {
          id: 'd4',
          name: 'Dr. Robert Wilson',
          specialization: 'Orthopedic Surgeon',
          available: true,
          availableSlots: ['08:00 AM', '12:00 PM', '03:00 PM', '05:00 PM']
        },
        {
          id: 'd5',
          name: 'Dr. Lisa Anderson',
          specialization: 'Dermatologist',
          available: true,
          availableSlots: ['10:00 AM', '11:00 AM', '01:00 PM']
        }
      ]
    },
    {
      id: 'h3',
      name: 'Sunset Healthcare',
      address: '789 Pine Road, Sunset',
      doctors: [
        {
          id: 'd6',
          name: 'Dr. James Brown',
          specialization: 'General Physician',
          available: true,
          availableSlots: ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM', '04:00 PM']
        },
        {
          id: 'd7',
          name: 'Dr. Maria Garcia',
          specialization: 'Gynecologist',
          available: true,
          availableSlots: ['09:00 AM', '10:30 AM', '02:00 PM']
        }
      ]
    }
  ];

  ngOnInit(): void {
    // Initialize synth only in browser (not during SSR)
    if (typeof window !== 'undefined') {
      this.synth = window.speechSynthesis;
      this.initializeSpeechRecognition();
      // Delay initial greeting to ensure component is fully loaded
      setTimeout(() => {
        if (this.synth) {
          this.speak('Hello! I am your voice assistant. I can help you book hospital appointments and check available doctors. How can I assist you today?');
        }
      }, 1000);
    } else {
      // SSR: just initialize without browser APIs
      this.speechSupported.set(false);
    }
  }

  ngOnDestroy(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (error) {
        console.error('Error stopping recognition on destroy:', error);
      }
    }
    if (this.synth) {
      this.synth.cancel();
    }
  }

  private initializeSpeechRecognition(): void {
    // Check if we're in browser (not SSR)
    if (typeof window === 'undefined') {
      this.speechSupported.set(false);
      return;
    }
    
    try {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      
      if (!SpeechRecognition) {
        console.warn('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
        this.speechSupported.set(false);
        this.errorMessage.set('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
        return;
      }
      
      this.speechSupported.set(true);
      this.errorMessage.set('');

      this.recognition = new SpeechRecognition();
      this.recognition.continuous = true; // Keep listening longer
      this.recognition.interimResults = true; // Show real-time results
      this.recognition.lang = 'en-US';
      this.recognition.maxAlternatives = 3; // Get more alternatives for better accuracy
      
      // Try to extend timeout (if supported)
      try {
        if ('grammars' in this.recognition) {
          // Some browsers support grammars
        }
      } catch (e) {
        // Ignore
      }

      this.recognition.onstart = () => {
        this.isListening.set(true);
      };

      this.recognition.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';
        
        // Process all results - get the best match
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.length > 0) {
            // Get the most confident result
            const transcript = result[0].transcript;
            if (result.isFinal) {
              finalTranscript += transcript + ' ';
            } else {
              interimTranscript += transcript;
            }
          }
        }
        
        // Update transcript with interim results for real-time feedback
        if (interimTranscript) {
          this.transcript.set(interimTranscript);
        }
        
        // Process final transcript when speech ends
        if (finalTranscript.trim()) {
          const cleanedTranscript = finalTranscript.trim();
          this.transcript.set(cleanedTranscript);
          this.addToConversation('user', cleanedTranscript);
          
          // Always respond with voice
          setTimeout(() => {
            this.processCommand(cleanedTranscript);
          }, 300);
        }
      };

      this.recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        
        let errorMessage = '';
        let shouldSpeak = true;
        
        switch (event.error) {
          case 'no-speech':
            // This happens when no speech is detected - wait a bit before showing error
            errorMessage = 'I did not hear anything. Please speak clearly into your microphone.';
            // Don't immediately stop - let user try again
            break;
          case 'audio-capture':
            errorMessage = 'No microphone found. Please check your microphone connection.';
            this.isListening.set(false);
            break;
          case 'not-allowed':
            errorMessage = 'Microphone permission denied. Please click the lock icon in the address bar and allow microphone access.';
            this.isListening.set(false);
            this.speechSupported.set(false);
            break;
          case 'network':
            errorMessage = 'Network error. Please check your internet connection.';
            this.isListening.set(false);
            break;
          case 'aborted':
            // User stopped manually, don't show error
            shouldSpeak = false;
            this.isListening.set(false);
            return;
          case 'bad-grammar':
          case 'language-not-supported':
            errorMessage = 'Language not supported. Please try speaking in English.';
            this.isListening.set(false);
            break;
          default:
            errorMessage = `Recognition error: ${event.error}. Please try again.`;
            this.isListening.set(false);
        }
        
        if (shouldSpeak && errorMessage) {
          this.errorMessage.set(errorMessage);
          this.speak(errorMessage);
        }
      };

      this.recognition.onend = () => {
        // Only stop if we have a result, otherwise restart for continuous listening
        if (this.isListening() && !this.transcript().trim()) {
          // No result yet, restart listening
          try {
            setTimeout(() => {
              if (this.isListening()) {
                this.recognition.start();
              }
            }, 100);
          } catch (e) {
            // Already started or error, just stop
            this.isListening.set(false);
          }
        } else {
          this.isListening.set(false);
        }
      };
    } catch (error) {
      console.error('Error initializing speech recognition:', error);
    }
  }

  startListening(): void {
    if (!this.recognition) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        this.speechSupported.set(false);
        this.errorMessage.set('Speech recognition is not supported. Please use Chrome or Edge browser.');
        this.speak('Speech recognition is not supported in your browser. Please use Chrome or Edge.');
        return;
      }
      this.initializeSpeechRecognition();
    }
    
    if (!this.recognition) {
      return;
    }
    
    if (!this.isListening() && !this.isSpeaking()) {
      try {
        // Clear any previous transcript and errors
        this.transcript.set('');
        this.errorMessage.set('');
        
        // Start recognition
        this.recognition.start();
        
        // Give user feedback immediately
        this.speak('I am listening. Please speak now.');
        
      } catch (error: any) {
        console.error('Error starting recognition:', error);
        const errorMsg = error.message || 'Could not start listening';
        this.errorMessage.set(errorMsg);
        this.isListening.set(false);
        
        // If error is about already running, try to stop and restart
        if (errorMsg.includes('already') || errorMsg.includes('started')) {
          try {
            this.recognition.stop();
            setTimeout(() => {
              this.recognition.start();
            }, 500);
          } catch (e) {
            this.speak('Please wait a moment and try again.');
          }
        } else {
          this.speak('Sorry, I could not start listening. Please check your microphone permissions and try again.');
        }
      }
    }
  }

  stopListening(): void {
    if (this.recognition && this.isListening()) {
      try {
        this.recognition.stop();
        this.isListening.set(false);
        // Process any pending transcript
        if (this.transcript() && this.transcript().trim()) {
          const transcript = this.transcript().trim();
          this.addToConversation('user', transcript);
          this.processCommand(transcript);
        } else {
          // No transcript, show helpful message
          this.speak('I did not catch that. You can try typing your request or click the microphone again.');
          this.showTextInput.set(true);
        }
      } catch (error) {
        console.error('Error stopping recognition:', error);
        this.isListening.set(false);
      }
    }
  }
  
  toggleTextInput(): void {
    this.showTextInput.update(v => !v);
  }
  
  submitTextInput(): void {
    const text = this.textInput().trim();
    if (text) {
      this.transcript.set(text);
      this.addToConversation('user', text);
      this.processCommand(text);
      this.textInput.set('');
      this.showTextInput.set(false);
    }
  }
  
  useQuickCommand(command: string): void {
    this.transcript.set(command);
    this.addToConversation('user', command);
    this.processCommand(command);
  }

  speak(text: string): void {
    // Check if we're in browser and synth is available
    if (typeof window === 'undefined') {
      // SSR: just add to conversation without speaking
      this.addToConversation('assistant', text);
      return;
    }
    
    if (!this.synth) {
      this.synth = window.speechSynthesis;
    }
    
    if (!this.synth) {
      // Fallback: just add to conversation
      this.addToConversation('assistant', text);
      return;
    }
    
    this.synth.cancel();
    this.isSpeaking.set(true);
    
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;
    utterance.lang = 'en-US';

    utterance.onend = () => {
      this.isSpeaking.set(false);
    };

    utterance.onerror = (error) => {
      console.error('Speech synthesis error:', error);
      this.isSpeaking.set(false);
    };

    try {
      this.synth.speak(utterance);
      this.addToConversation('assistant', text);
    } catch (error) {
      console.error('Error speaking:', error);
      this.isSpeaking.set(false);
      // Still add to conversation even if speaking fails
      this.addToConversation('assistant', text);
    }
  }

  private addToConversation(role: 'user' | 'assistant', text: string): void {
    this.conversation.update(conv => [...conv, { role, text }]);
  }

  private processCommand(command: string): void {
    const lowerCommand = command.toLowerCase().trim();
    
    // Always respond - be more conversational and flexible
    let responded = false;

    // Check available doctors - more flexible matching
    if (lowerCommand.includes('doctor') || lowerCommand.includes('available') || lowerCommand.includes('list doctor')) {
      this.handleListDoctors(lowerCommand);
      responded = true;
    }
    // Book appointment - more flexible matching
    else if (lowerCommand.includes('book') || lowerCommand.includes('appointment') || lowerCommand.includes('schedule') || lowerCommand.includes('reserve')) {
      this.handleBookAppointment(lowerCommand);
      responded = true;
    }
    // List hospitals - more flexible matching
    else if (lowerCommand.includes('hospital') || lowerCommand.includes('list hospital') || lowerCommand.includes('show hospital')) {
      this.handleListHospitals();
      responded = true;
    }
    // Help
    else if (lowerCommand.includes('help') || lowerCommand.includes('what can you do') || lowerCommand.includes('what do you do')) {
      this.handleHelp();
      responded = true;
    }
    // Greetings
    else if (lowerCommand.includes('hello') || lowerCommand.includes('hi') || lowerCommand.includes('hey')) {
      this.speak('Hello! I am your voice assistant. I can help you book hospital appointments and check available doctors. What would you like to do?');
      responded = true;
    }
    // Thank you
    else if (lowerCommand.includes('thank') || lowerCommand.includes('thanks')) {
      this.speak('You are welcome! Is there anything else I can help you with?');
      responded = true;
    }
    // Questions about capabilities
    else if (lowerCommand.includes('what') && (lowerCommand.includes('can') || lowerCommand.includes('do'))) {
      this.handleHelp();
      responded = true;
    }
    // Default - be more conversational and helpful
    if (!responded) {
      // Try to understand context and respond helpfully
      if (lowerCommand.length > 0) {
        this.speak(`I understand you said "${command}". I can help you with hospital bookings and doctor availability. You can say "list hospitals", "show doctors", or "book appointment". What would you like to do?`);
      } else {
        this.speak('I am here to help you book hospital appointments and check available doctors. What would you like to do?');
      }
    }
  }

  private handleListHospitals(): void {
    const hospitalNames = this.hospitals.map(h => h.name).join(', ');
    this.speak(`Here are the available hospitals: ${hospitalNames}. Which hospital would you like to know more about?`);
  }

  private handleListDoctors(command: string): void {
    let hospital: Hospital | null = null;

    // Try to find hospital mentioned in command - more flexible matching
    for (const h of this.hospitals) {
      const hospitalNameLower = h.name.toLowerCase();
      const hospitalWords = hospitalNameLower.split(' ');
      
      // Check if any significant word from hospital name is in command
      const found = hospitalWords.some(word => 
        word.length > 3 && command.includes(word)
      ) || command.includes(hospitalNameLower) || command.includes(h.id);
      
      if (found) {
        hospital = h;
        break;
      }
    }

    // If no hospital specified, use current one or ask
    if (!hospital) {
      if (this.currentHospital()) {
        hospital = this.currentHospital()!;
      } else {
        this.speak('Please specify which hospital. For example, say "available doctors at City General Hospital" or just "City General".');
        return;
      }
    }

    this.currentHospital.set(hospital);
    const availableDocs = hospital.doctors.filter(d => d.available);
    this.availableDoctors.set(availableDocs);

    if (availableDocs.length === 0) {
      this.speak(`Sorry, there are no available doctors at ${hospital.name} right now.`);
      return;
    }

    let response = `Here are the available doctors at ${hospital.name}: `;
    availableDocs.forEach((doc, index) => {
      response += `${doc.name}, specializing in ${doc.specialization}. `;
      if (index < availableDocs.length - 1) {
        response += 'Next, ';
      }
    });

    response += `You can book an appointment with any of these doctors. Just say "book appointment with [doctor name]" or tell me which doctor you prefer.`;
    this.speak(response);
  }

  private handleBookAppointment(command: string): void {
    let hospital: Hospital | null = null;
    let doctor: Doctor | null = null;
    let slot: string | null = null;
    let patientName = 'Patient';

    // Extract hospital name - more flexible matching
    for (const h of this.hospitals) {
      const hospitalNameLower = h.name.toLowerCase();
      const hospitalWords = hospitalNameLower.split(' ');
      
      const found = hospitalWords.some(word => 
        word.length > 3 && command.includes(word)
      ) || command.includes(hospitalNameLower);
      
      if (found) {
        hospital = h;
        break;
      }
    }

    if (!hospital && this.currentHospital()) {
      hospital = this.currentHospital()!;
    }

    if (!hospital) {
      this.speak('Please specify which hospital you want to book at. Say the hospital name.');
      return;
    }

    // Extract doctor name - more flexible matching
    for (const doc of hospital.doctors) {
      const docNameLower = doc.name.toLowerCase();
      const docWords = docNameLower.split(' ');
      const specializationLower = doc.specialization.toLowerCase();
      
      // Check for doctor's last name or full name or specialization
      const found = docWords.some(word => 
        word.length > 3 && command.includes(word)
      ) || command.includes(docNameLower) || command.includes(specializationLower);
      
      if (found) {
        doctor = doc;
        break;
      }
    }

    if (!doctor) {
      const doctorNames = hospital.doctors.map(d => d.name).join(', ');
      this.speak(`Please specify which doctor at ${hospital.name}. Here are the available doctors: ${doctorNames}`);
      return;
    }

    // Extract time slot - improved pattern matching
    const timePatterns = [
      /(\d{1,2}):?(\d{2})?\s?(am|pm)/gi,
      /(\d{1,2})\s?(am|pm)/gi,
      /morning|afternoon|evening/gi,
      /first slot|second slot|third slot|last slot/gi
    ];

    for (const pattern of timePatterns) {
      const match = command.match(pattern);
      if (match) {
        const matched = match[0].toLowerCase();
        // Handle slot position requests
        if (matched.includes('first')) {
          slot = doctor.availableSlots[0] || null;
        } else if (matched.includes('second') && doctor.availableSlots.length > 1) {
          slot = doctor.availableSlots[1];
        } else if (matched.includes('third') && doctor.availableSlots.length > 2) {
          slot = doctor.availableSlots[2];
        } else if (matched.includes('last')) {
          slot = doctor.availableSlots[doctor.availableSlots.length - 1];
        } else {
          slot = match[0];
        }
        break;
      }
    }

    // Use first available slot if none specified
    if (!slot && doctor.availableSlots.length > 0) {
      slot = doctor.availableSlots[0];
    }

    if (!slot) {
      this.speak(`Please specify a time slot. Available slots for ${doctor.name} are: ${doctor.availableSlots.join(', ')}`);
      return;
    }

    // Extract patient name - improved extraction
    const namePatterns = [
      /name is (\w+)/i,
      /i am (\w+)/i,
      /i'm (\w+)/i,
      /for (\w+)/i,
      /patient name is (\w+)/i
    ];
    
    for (const pattern of namePatterns) {
      const nameMatch = command.match(pattern);
      if (nameMatch && nameMatch[1]) {
        patientName = nameMatch[1];
        break;
      }
    }

    // Create booking
    const booking: Booking = {
      id: `b${Date.now()}`,
      hospitalId: hospital.id,
      hospitalName: hospital.name,
      doctorId: doctor.id,
      doctorName: doctor.name,
      slot: slot,
      date: new Date().toLocaleDateString(),
      patientName: patientName
    };

    this.bookings.update(bookings => [booking, ...bookings]);

    const response = `Great! I have booked an appointment for ${patientName} with ${doctor.name} at ${hospital.name} on ${booking.date} at ${slot}. Your booking ID is ${booking.id}. Is there anything else I can help you with?`;
    this.speak(response);
  }

  private handleHelp(): void {
    const helpText = `I can help you with the following: 
      1. List all hospitals - say "list hospitals"
      2. Check available doctors - say "available doctors at [hospital name]"
      3. Book an appointment - say "book appointment with [doctor name] at [hospital name]"
      What would you like to do?`;
    this.speak(helpText);
  }

  clearConversation(): void {
    this.conversation.set([]);
    this.transcript.set('');
  }

  cancelBooking(bookingId: string): void {
    this.bookings.update(bookings => bookings.filter(b => b.id !== bookingId));
    this.speak('Booking cancelled successfully.');
  }

  clearError(): void {
    this.errorMessage.set('');
  }
}

