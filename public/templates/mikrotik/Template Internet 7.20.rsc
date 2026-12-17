# MikroTik internet only, RouterOS 7.20 and later (AS and router-id on a BGP instance)
# Single link, management over Loopback205 (SSTP spoke + BGP to JKTTBSMKGW1), LAN on bridge "LAN".
/interface bridge
add name=LAN
add name=Loopback205
/interface ethernet
set [ find default-name=[WAN_PORT] ] comment="TO INTERNET"
/interface sstp-client
add connect-to=202.152.32.204 disabled=no name=spoke-sstp-1 password=CUvSKvHQ8lWYvYr user=ov-spoke-1
/ip pool
add name=dhcp_pool0 ranges=[DHCP_RANGE]
/ip dhcp-server
add address-pool=dhcp_pool0 disabled=no interface=LAN name=dhcp1
/interface bridge port
[BRIDGE_PORTS]
/ip address
add address=[IP_WAN] comment="INET LINTASARTA" interface=[WAN_PORT] network=[NETWORK_WAN]
add address=[IP_LAN] comment=LAN interface=LAN network=[NETWORK_LAN]
add address=[IP_LOOPBACK205] interface=Loopback205 network=[IP_LOOPBACK205]
/ip dhcp-server network
add address=[SUBNET_LAN] dns-server=202.152.0.2,202.152.5.36 gateway=[IP_GATEWAY_LAN]
/ip firewall nat
add action=masquerade chain=srcnat out-interface=[WAN_PORT]
/ip route
add distance=1 gateway=[IP_GATEWAY_WAN]
/ip service
set telnet disabled=yes
set ftp disabled=yes
set www disabled=yes
set ssh address="182.23.11.16/28,202.152.1.0/24,103.8.185.80/32,123.231.139.13/32,172.29.191.0/27,123.231.139.128/27,123.231.138.144/28,123.231.138.0/26" port=11001
set api disabled=yes
set winbox address="182.23.11.16/28,202.152.1.0/24,103.8.185.80/32,123.231.139.13/32,172.29.191.0/27,123.231.139.128/27,123.231.138.144/28,123.231.138.0/26" port=11006
set api-ssl disabled=yes
/radius
add address=172.29.191.12 secret=laadmin service=login src-address=[IP_LOOPBACK205]
add address=172.29.191.13 secret=laadmin service=login src-address=[IP_LOOPBACK205]
/ip firewall address-list
add address=[IP_LOOPBACK205]/32 list=BGP205-NETWORKS
/routing bgp instance
add as=4200000002 name=BGP205 router-id=[IP_LOOPBACK205]
/routing bgp connection
add instance=BGP205 local.role=ebgp name=JKTTBSMKGW1 output.network=BGP205-NETWORKS remote.address=100.112.127.254 remote.as=4200000000
/snmp
set enabled=yes trap-version=2
/system clock
set time-zone-name=Asia/Jakarta
/system identity
set name=[HOSTNAME]
/system note
set note="Access is restricted! This device managed is by Lintasarta. If you can not access to this device, please contact Service Escalation/NMS Team"
/system ntp client
set enabled=yes
/system ntp client servers
add address=123.231.138.90
/user aaa
set default-group=full use-radius=yes
