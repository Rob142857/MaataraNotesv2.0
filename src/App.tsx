import { useState, useEffect } from 'react'
import { initWasm, dilithiumKeygen, dilithiumSign, buildBlockPreimage, aesGcmWrap, aesGcmUnwrap, b64uEncode, buildPolicyPreimage, buildMintPreimage } from '@maatara/core-pqc'
// Import WASM separately if needed
import '@maatara/core-pqc-wasm'
import './App.css'

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [passphrase, setPassphrase] = useState('')
  const [secretKey, setSecretKey] = useState('')
  const [publicKey, setPublicKey] = useState('')
  const [notes, setNotes] = useState<{id: number, content: string}[]>([])
  const [newNote, setNewNote] = useState('')
  const [roomName, setRoomName] = useState('')
  const [users, setUsers] = useState<string[]>([])
  const [threshold, setThreshold] = useState(1)
  const [showRooms, setShowRooms] = useState(false)
  const [page, setPage] = useState<'notes' | 'manage'>('notes')
  const [search, setSearch] = useState('')
  const [showProfile, setShowProfile] = useState(false)
  const [profileName, setProfileName] = useState('')
  const [profileBio, setProfileBio] = useState('')
  const [showInbox, setShowInbox] = useState(false)
  const [messages, setMessages] = useState<{content: string}[]>([])
  const [recipientPub, setRecipientPub] = useState('')
  const [messageContent, setMessageContent] = useState('')
  const [showMinting, setShowMinting] = useState(false)
  const [tokenName, setTokenName] = useState('')
  const [tokenSupply, setTokenSupply] = useState(1000)
  const [wasmInitialized, setWasmInitialized] = useState(false)

  useEffect(() => {
    console.log('Starting WASM initialization...')
    console.log('Available functions:', { initWasm, dilithiumKeygen })

    // Try immediate initialization first
    initWasm().then(() => {
      console.log('WASM initialized successfully on first attempt')
      setWasmInitialized(true)
    }).catch(error => {
      console.error('First WASM initialization failed:', error)

      // Wait a bit and try again
      setTimeout(() => {
        console.log('Retrying WASM initialization...')
        initWasm().then(() => {
          console.log('WASM initialized successfully on retry')
          setWasmInitialized(true)
        }).catch(retryError => {
          console.error('Retry WASM initialization failed:', retryError)

          // Try manual loading as last resort
          console.log('Attempting manual WASM loading...')
          try {
            // Check if WASM is available via different paths
            const checkWasm = async () => {
              try {
                const response = await fetch('/node_modules/@maatara/core-pqc-wasm/maataracorepqc_bg.wasm')
                if (response.ok) {
                  const bytes = await response.arrayBuffer()
                  await WebAssembly.instantiate(bytes)
                  await initWasm()
                  console.log('Manual WASM loading successful')
                  setWasmInitialized(true)
                } else {
                  throw new Error(`WASM fetch failed: ${response.status}`)
                }
              } catch (manualError) {
                console.error('Manual WASM loading failed:', manualError)
                alert('Unable to load cryptographic functions. Please check the browser console and try refreshing the page.')
              }
            }
            checkWasm()
          } catch (fallbackError) {
            console.error('All WASM loading attempts failed:', fallbackError)
          }
        })
      }, 2000)
    })
  }, [])

  const retryWasmInit = () => {
    console.log('Manual WASM initialization retry...')
    setWasmInitialized(false)
    initWasm().then(() => {
      console.log('WASM initialized on manual retry')
      setWasmInitialized(true)
    }).catch(error => {
      console.error('Manual WASM retry failed:', error)
      alert('Still unable to load cryptographic functions. Please check the browser console for details.')
    })
  }

  const generatePassphrase = () => {
    // Simple 12 word passphrase
    const words = ['apple', 'banana', 'cherry', 'date', 'elderberry', 'fig', 'grape', 'honeydew', 'kiwi', 'lemon', 'mango', 'orange']
    return words.join(' ')
  }

  const deriveKEK = async (pass: string) => {
    // Simple key derivation for now - use first 32 bytes of passphrase hash
    const passBytes = new TextEncoder().encode(pass)
    const hashBuffer = await crypto.subtle.digest('SHA-256', passBytes)
    const hashArray = new Uint8Array(hashBuffer)
    return b64uEncode(hashArray.slice(0, 32))
  }

  const createGenesisBlock = async (publicKey: string, secretKey: string) => {
    const timestamp = Date.now().toString()
    const genesisMessage = 'Genesis block - Maatara Notes Veritas Chain'
    const dataHash = b64uEncode(new TextEncoder().encode(genesisMessage))

    const { msg_b64u } = await buildBlockPreimage({
      index: '1',
      timestamp,
      previousHash: '0',
      dataHash,
      metadataHash: '',
      signatureAlg: 'dilithium2',
      ownerPublicKey: publicKey,
      contentType: 'text/plain',
      version: 2
    })

    const sig = await dilithiumSign(msg_b64u!, secretKey)

    return {
      index: '1',
      timestamp,
      previousHash: '0',
      dataHash,
      metadataHash: '',
      signature: sig.signature_b64u,
      signatureAlg: 'dilithium2',
      ownerPublicKey: publicKey,
      contentType: 'text/plain',
      version: 2,
      data: genesisMessage
    }
  }

  const createAccount = async () => {
    try {
      console.log('Creating account...')
      const keys = await dilithiumKeygen()
      console.log('Keys generated:', keys)
      const pass = generatePassphrase()
      console.log('Passphrase:', pass)
      const kek = await deriveKEK(pass)
      console.log('KEK derived')
      const wrapped = await aesGcmWrap(keys.secret_b64u, kek, '')
      console.log('Secret wrapped')

      // Store keys locally
      localStorage.setItem('maatara-secret', JSON.stringify(wrapped))
      localStorage.setItem('maatara-public', keys.public_b64u)

      // Create genesis block for the Veritas chain
      console.log('Creating genesis block...')
      const genesisBlock = await createGenesisBlock(keys.public_b64u, keys.secret_b64u)
      console.log('Genesis block created')

      // Store genesis block in R2 via Cloudflare Worker
      const response = await fetch('https://notes.ma-atara.io/api/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(genesisBlock)
      })

      if (!response.ok) {
        throw new Error(`Failed to store genesis block: ${response.status}`)
      }

      console.log('Genesis block stored successfully')
      alert(`Account created! Your passphrase: ${pass}. Save it securely!\n\nYour Veritas chain has been initialized with the genesis block.`)

      // Set logged in state
      setSecretKey(keys.secret_b64u)
      setPublicKey(keys.public_b64u)
      setIsLoggedIn(true)

      console.log('Account created successfully')
    } catch (error) {
      console.error('Error creating account:', error)
      alert('Error creating account: ' + (error instanceof Error ? error.message : String(error)))
    }
  }

  const login = async () => {
    const encryptedSecret = localStorage.getItem('maatara-secret')
    const pub = localStorage.getItem('maatara-public')
    if (!encryptedSecret || !pub) {
      alert('No account found')
      return
    }
    const kek = await deriveKEK(passphrase)
    try {
      const wrapped = JSON.parse(encryptedSecret)
      const result = await aesGcmUnwrap(wrapped.ciphertext, kek, wrapped.tag, wrapped.nonce)
      const plaintext = result as unknown as string
      setSecretKey(plaintext)
      setPublicKey(pub)
      setIsLoggedIn(true)
      // Load notes from blockchain
      loadNotes()
    } catch {
      alert('Invalid passphrase')
    }
  }

  const loadNotes = async () => {
    // Fetch blocks from Cloudflare Worker
    const response = await fetch('https://notes.ma-atara.io/api/blocks')
    const blocks = await response.json()
    // Decrypt and set notes
    // For simplicity, assume notes are stored as data
    setNotes(blocks.map((b: { index: string; data: string }) => ({ id: parseInt(b.index), content: b.data })))
  }

  const addNote = async () => {
    if (!newNote) return
    const timestamp = Date.now().toString()
    const dataHash = b64uEncode(new TextEncoder().encode(newNote))
    const previousHash = notes.length > 0 ? notes[notes.length - 1].id.toString() : '0'
    const { msg_b64u } = await buildBlockPreimage({
      index: (notes.length + 1).toString(),
      timestamp,
      previousHash,
      dataHash,
      metadataHash: '',
      signatureAlg: 'dilithium2',
      ownerPublicKey: publicKey,
      contentType: 'text/plain',
      version: 2
    })
    const sig = await dilithiumSign(msg_b64u!, secretKey)
    const block = {
      index: (notes.length + 1).toString(),
      timestamp,
      previousHash,
      dataHash,
      metadataHash: '',
      signature: sig.signature_b64u,
      signatureAlg: 'dilithium2',
      ownerPublicKey: publicKey,
      contentType: 'text/plain',
      version: 2,
      data: newNote
    }
    // POST to Cloudflare Worker
    await fetch('https://maataranotesv2.your-subdomain.workers.dev/api/blocks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(block)
    })
    setNotes([...notes, { id: notes.length + 1, content: newNote }])
    setNewNote('')
  }

  const filteredNotes = notes.filter(note => note.content.toLowerCase().includes(search.toLowerCase()))

  const createRoom = () => {
    const signers = users.map((pub, i) => ({ id: `user${i}`, publicKeyB64u: pub }))
    const policy = { version: 'v1', threshold, signers }
    buildPolicyPreimage(policy).then(({ msg_b64u }) => {
      dilithiumSign(msg_b64u!, secretKey).then(sig => {
        const attestation = { alg: 'dilithium2', publicKeyB64u: publicKey, signatureB64u: sig.signature_b64u }
        fetch('https://maataranotesv2.your-subdomain.workers.dev/api/policies', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ policy, attestations: [attestation] })
        }).then(() => alert('Room created'))
      })
    })
  }

  const createProfile = () => {
    const header = { createdAt: Date.now(), royalty: { receiver: publicKey, bps: 0 } }
    const asset = { id: 'profile', sha256: b64uEncode(new TextEncoder().encode(JSON.stringify({ name: profileName, bio: profileBio }))), mediaType: 'application/json' }
    buildMintPreimage(header, asset).then(({ msg_b64u }) => {
      dilithiumSign(msg_b64u!, secretKey).then(sig => {
        const attestation = { alg: 'dilithium2', publicKeyB64u: publicKey, signatureB64u: sig.signature_b64u }
        fetch('https://maataranotesv2.your-subdomain.workers.dev/api/assets/mint', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ header, asset, attestations: [attestation] })
        }).then(() => alert('Profile set'))
      })
    })
  }

  const sendMessage = () => {
    const header = { createdAt: Date.now(), royalty: { receiver: publicKey, bps: 0 } }
    const asset = { id: 'message', sha256: b64uEncode(new TextEncoder().encode(messageContent)), mediaType: 'text/plain' }
    buildMintPreimage(header, asset).then(({ msg_b64u }) => {
      dilithiumSign(msg_b64u!, secretKey).then(sig => {
        const attestation = { alg: 'dilithium2', publicKeyB64u: publicKey, signatureB64u: sig.signature_b64u }
        fetch('https://maataranotesv2.your-subdomain.workers.dev/api/assets/mint', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ header, asset, attestations: [attestation], to: recipientPub })
        }).then(() => alert('Message sent'))
      })
    })
  }

  const mintToken = () => {
    const header = { createdAt: Date.now(), royalty: { receiver: publicKey, bps: 0 } }
    const asset = { id: tokenName, sha256: b64uEncode(new TextEncoder().encode(tokenSupply.toString())), mediaType: 'text/plain' }
    buildMintPreimage(header, asset).then(({ msg_b64u }) => {
      dilithiumSign(msg_b64u!, secretKey).then(sig => {
        const attestation = { alg: 'dilithium2', publicKeyB64u: publicKey, signatureB64u: sig.signature_b64u }
        fetch('https://maataranotesv2.your-subdomain.workers.dev/api/assets/mint', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ header, asset, attestations: [attestation] })
        }).then(() => alert('Token minted'))
      })
    })
  }

  const ManageChain = () => (
    <div>
      <h2>Manage Veritas Chain</h2>
      <div>
        <label>
          <input type="checkbox" checked={showRooms} onChange={(e) => setShowRooms(e.target.checked)} /> Create Rooms (Multisig)
        </label>
        {showRooms && (
          <div>
            <input placeholder="Room Name" value={roomName} onChange={(e) => setRoomName(e.target.value)} />
            <input placeholder="User Public Keys (comma separated)" onChange={(e) => setUsers(e.target.value.split(',').map(s => s.trim()))} />
            <input type="number" placeholder="Threshold" value={threshold} onChange={(e) => setThreshold(parseInt(e.target.value))} />
            <button onClick={createRoom}>Create Room</button>
          </div>
        )}
      </div>
      <div>
        <label>
          <input type="checkbox" checked={showProfile} onChange={(e) => setShowProfile(e.target.checked)} /> Public Profile Endpoint
        </label>
        {showProfile && (
          <div>
            <input placeholder="Name" value={profileName} onChange={(e) => setProfileName(e.target.value)} />
            <textarea placeholder="Bio" value={profileBio} onChange={(e) => setProfileBio(e.target.value)} />
            <button onClick={createProfile}>Set Profile</button>
          </div>
        )}
      </div>
      <div>
        <label>
          <input type="checkbox" checked={showInbox} onChange={(e) => setShowInbox(e.target.checked)} /> Inbox UI
        </label>
        {showInbox && (
          <div>
            <input placeholder="Recipient Public Key" value={recipientPub} onChange={(e) => setRecipientPub(e.target.value)} />
            <textarea placeholder="Message" value={messageContent} onChange={(e) => setMessageContent(e.target.value)} />
            <button onClick={sendMessage}>Send Message</button>
            <div>
              {messages.map((msg, i) => <div key={i}>{msg.content}</div>)}
            </div>
          </div>
        )}
      </div>
      <div>
        <label>
          <input type="checkbox" checked={showMinting} onChange={(e) => setShowMinting(e.target.checked)} /> Token Minting
        </label>
        {showMinting && (
          <div>
            <input placeholder="Token Name" value={tokenName} onChange={(e) => setTokenName(e.target.value)} />
            <input type="number" placeholder="Supply" value={tokenSupply} onChange={(e) => setTokenSupply(parseInt(e.target.value))} />
            <button onClick={mintToken}>Mint Token</button>
          </div>
        )}
      </div>
    </div>
  )

  if (!isLoggedIn) {
    return (
      <div className="auth">
        <h1>Maatara Notes</h1>
        <button onClick={createAccount} disabled={!wasmInitialized}>
          {wasmInitialized ? 'Create Account' : 'Initializing...'}
        </button>
        {!wasmInitialized && (
          <button onClick={retryWasmInit} style={{ marginTop: '10px', backgroundColor: '#ff6b6b' }}>
            Retry Initialization
          </button>
        )}
        <input
          type="password"
          placeholder="Enter passphrase"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
        />
        <button onClick={login}>Login</button>
      </div>
    )
  }

  return (
    <div className="app">
      <h1>Maatara Notes</h1>
      <nav>
        <button onClick={() => setPage('notes')}>Notes</button>
        <button onClick={() => setPage('manage')}>Manage Chain</button>
      </nav>
      {page === 'notes' ? (
        <>
          <input
            type="text"
            placeholder="Search notes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <textarea
            placeholder="New note"
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
          />
          <button onClick={addNote}>Add Note</button>
          <div className="notes">
            {filteredNotes.map(note => (
              <div key={note.id} className="note">
                {note.content}
              </div>
            ))}
          </div>
        </>
      ) : (
        <ManageChain />
      )}
    </div>
  )
}

export default App
