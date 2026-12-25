// Turns a packed height picture (made by tools/heights.mjs) back into heights in metres.
/** What a height should be, going by the ones to its left and above. */
export function guess(q,i,n){const x=i%n;if(i<n)return x?q[i-1]:0;const u=q[i-n];if(!x)return u;const a=q[i-1],c=q[i-n-1],p=a+u-c,lo=a<u?a:u,hi=a<u?u:a;return c>=hi?lo:c<=lo?hi:p}
export function unpack(b,n,step){const N=n*n,q=new Int32Array(N),h=new Float32Array(N);for(let i=0;i<N;i++){const z=b[i]|b[N+i]<<8;q[i]=guess(q,i,n)+(z&1?-(z+1>>1):z>>1);h[i]=q[i]*step}return h}
